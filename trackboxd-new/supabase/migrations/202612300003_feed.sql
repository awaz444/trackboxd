begin;
set local search_path=conversation,public;
create function post_json(e entries,v text) returns jsonb language sql stable set search_path=conversation,public as $$
 select jsonb_build_object('key',e.key,'id',e.id,'kind',e.kind,'created_at',e.created_at,
 'text',e.text,'rating',e.rating,'timestamp',e.stamp,
 'user',jsonb_build_object('id',u.id,'name',u.name,'image_url',u.image_url),
 'track',jsonb_build_object('name',s.name,'artist',s.artist,'album',s.album,'cover_url',s.cover_url),
 'href',case when s.type='album' then '/albums/' else '/songs/' end||s.id,
 'journal',case when e.journal_id is not null then jsonb_build_object('id',e.journal_id,'title',e.journal_title,'cover',e.journal_cover) end,
 'public',e.published and not u.profile_private,
 'like_count',(select count(*) from public.likes where target_type::text=e.kind and target_id::text=e.id and not blocked(user_id,v)),
 'liked',exists(select from public.likes where target_type::text=e.kind and target_id::text=e.id and user_id=v),
 'reposted',exists(select from marks where post=e.key and actor=v and kind='repost'),
 'reposts',(select count(*) from marks where post=e.key and kind='repost' and visible(v,actor) and e.published and not u.profile_private),
 'comments',(select count(*) from comments where post=e.key and not hidden and body is not null and not blocked(author,v)),
 'preview',(select coalesce(jsonb_agg(comment_json(t.row_data,v)),'[]') from
 (select c row_data from comments c where c.post=e.key and c.parent is null and c.body is not null and not c.hidden and not blocked(v,c.author) order by c.created_at desc,c.id desc limit 2)t)
 ) from public.users u,public.spotify_items s where u.id=e.user_id and s.id=e.item_id
$$;

create function public.timeline(v text,q jsonb) returns jsonb language plpgsql stable security definer set search_path=conversation,public as $$
declare tab text:=q->>'tab'; cutoff timestamptz:=least(clock_timestamp(),coalesce((q->>'snapshot')::timestamptz,clock_timestamp()));
 owner_id text:=q->>'profile'; result jsonb;
begin
 if q?'post' then
  return (select post_json(e,v) from readable(v) e where e.key=q->>'post');
 end if;
 if tab in ('popular-reviews','popular-annotations','new-on-trackboxd') then
  return (select coalesce(jsonb_agg(post_json(r.entry,v)),'[]') from
   (select e as entry from readable(v) e where e.published and visible(null,e.user_id)
   and e.kind=case when tab='popular-annotations' then 'annotation' else 'review' end
   and (tab='new-on-trackboxd' or (e.created_at>now()-interval '14 days' and nullif(btrim(e.text),'') is not null))
   order by case when tab<>'new-on-trackboxd' then (select count(*) from public.likes where target_id::text=e.id and target_type::text=e.kind) end desc,e.created_at desc
   limit case when tab='new-on-trackboxd' then 4 else 5 end) r);
 end if;
 if tab not in ('latest','friends','posts','replies','ratings') or tab is null then raise exception 'Invalid feed'; end if;
 if tab in ('posts','replies','ratings') and not visible(v,owner_id) then raise exception 'Private profile'; end if;
 with events as (
  select key,user_id as actor,created_at as happened,key as token,'original' as event,null::uuid as reply
  from entries where tab<>'replies' and (case when tab='ratings' then kind='review' else nullif(btrim(text),'') is not null end)
  union all
  select post,actor,created_at,'r:'||actor||':'||post,'repost',null from marks where kind='repost' and tab not in ('ratings','replies')
  union all
  select post,author,created_at,'c:'||id,'reply',id from comments where tab='replies' and not hidden and body is not null
 ), eligible as (
  select distinct on (case when tab='replies' then token else ev.key end) ev.*
  from events ev join readable(v) e on e.key=ev.key
  where happened<=cutoff and visible(v,actor)
  and (event<>'repost' or (e.published and visible(null,e.user_id) and nullif(btrim(e.text),'') is not null))
  and case tab when 'latest' then e.published and visible(null,e.user_id) and visible(null,actor)
   when 'friends' then e.published and exists(select from public.follows where follower_id=v and following_id=actor and accepted)
   else actor=owner_id and (e.published or v=owner_id) end
  order by (case when tab='replies' then token else ev.key end),happened desc,token desc
 ), page as (
  select * from eligible where not(q?'after') or (happened,token)<((q->>'after')::timestamptz,q->>'token')
  order by happened desc,token desc limit 20
 )
 select jsonb_build_object('snapshot',cutoff,'items',coalesce(jsonb_agg(post_json(e,v)||jsonb_build_object(
 'at',p.happened,'token',p.token,'by',case when p.event='repost' then u.name end,
 'reply',case when p.event='reply' then comment_json(c,v) end)
 order by p.happened desc,p.token desc),'[]')) into result
 from page p join entries e on e.key=p.key join public.users u on u.id=p.actor left join comments c on c.id=p.reply;
 return result;
end $$;
revoke all on function public.timeline(text,jsonb) from public,anon,authenticated;
grant execute on function public.timeline(text,jsonb) to service_role;
commit;
