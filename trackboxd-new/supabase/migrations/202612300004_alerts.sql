begin;
create table conversation.receipts(actor text references public.users on delete cascade, token text, seen timestamptz,primary key(actor,token));
-- Derive alerts from surviving actions so undo and audience changes take effect immediately.
create function public.social_alerts(v text,q jsonb) returns jsonb language plpgsql security definer set search_path=conversation,public as $$
declare result jsonb;
begin
 if v is null then raise exception 'Sign in required'; end if;
 if q->>'op'='read' then
 insert into receipts select v,t,clock_timestamp() from jsonb_array_elements_text(q->'ids') t
 on conflict(actor,token) do update set seen=excluded.seen;
 return 'true';
 end if;
 with events as (
 select 'comment' kind,c.id::text token,c.post,c.id as anchor,c.author actor,c.created_at at_time
 from comments c join entries e on e.key=c.post left join comments parent on parent.id=c.parent
 where c.body is not null and not c.hidden and
 ((c.parent is null and e.user_id=v) or (parent.author=v and parent.body is not null and not parent.hidden))
 union all
 select 'likeComment','like:'||c.id,c.post,c.id,r.actor,r.created_at from reactions r join comments c on r.comment_id=c.id
 where c.author=v and c.body is not null and not c.hidden
 union all
 select 'repost','repost:'||m.post,m.post,null,m.actor,m.created_at from marks m join entries e on e.key=m.post
 where m.kind='repost' and e.user_id=v and e.published and visible(null,v) and visible(v,m.actor)
 union all
 select 'like','like:'||e.key,e.key,null,l.user_id,l.created_at from public.likes l join entries e on e.id=l.target_id::text and e.kind=l.target_type::text
 where e.user_id=v and e.published
 union all
 select 'follow','follow:'||n.id,null,null,n.source_id,n.created_at from public.notifications n where n.user_id=v and n.type='follow'
 ), grouped as (
 select a.token,a.kind,a.post,a.anchor,max(at_time) latest,count(*) n,(array_agg(a.actor order by at_time desc))[1] sender
 from events a left join readable(v) e on a.post=e.key
 where a.actor<>v and not blocked(a.actor,v) and not exists(select from removed where target='account:'||a.actor)
 and (a.post is null or (e.key is not null and e.published and visible(a.actor,e.user_id) and not exists(select from marks where post=a.post and actor=v and kind='mute')))
 group by a.token,a.kind,a.post,a.anchor order by latest desc limit 100
 )
 select coalesce(jsonb_agg(jsonb_build_object('id',g.token,'type',g.kind,'created_at',g.latest,
 'is_read',coalesce(r.seen>=g.latest,false),'source_user',jsonb_build_object('id',u.id,'name',u.name,'image_url',u.image_url),
 'count',g.n,'href','/'||split_part(g.post,':',1)||'s/'||split_part(g.post,':',2)||coalesce('#comment-'||g.anchor,''))
 order by g.latest desc),'[]') into result from grouped g join public.users u on u.id=g.sender
 left join receipts r on r.actor=v and r.token in (g.token) ;
 return result;
end $$;
revoke all on function public.social_alerts(text,jsonb) from public,anon,authenticated;
grant execute on function public.social_alerts(text,jsonb) to service_role;
commit;
