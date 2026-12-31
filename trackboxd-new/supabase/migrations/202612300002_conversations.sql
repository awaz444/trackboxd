begin;
create schema conversation;
revoke all on schema conversation from public,anon,authenticated;
set local search_path=conversation,public;
-- Use the existing database's ID types, whether text or UUID.
create table targets as select r.id review_id,a.id annotation_id from reviews r,annotations a with no data;
alter table targets add column key text primary key,
 add foreign key(review_id) references public.reviews on delete cascade,
 add foreign key(annotation_id) references public.annotations on delete cascade,
 add check(num_nonnulls(review_id,annotation_id)=1 and
 key=coalesce('review:'||review_id::text,'annotation:'||annotation_id::text));
insert into targets(key,review_id) select 'review:'||id,id from reviews;
insert into targets(key,annotation_id) select 'annotation:'||id,id from annotations;
create function conversation.register() returns trigger language plpgsql security definer set search_path=conversation,public as $$
begin
 perform pg_advisory_xact_lock(hashtextextended(new.user_id,0));
 if (select count(*) from public.reviews where user_id=new.user_id and created_at>now()-interval '1 minute')
 + (select count(*) from public.annotations where user_id=new.user_id and created_at>now()-interval '1 minute')>30 then
 raise exception 'Too many entries. Try again shortly.'; end if;
 if tg_table_name='reviews' then insert into targets(key,review_id) values('review:'||new.id,new.id);
 else insert into targets(key,annotation_id) values('annotation:'||new.id,new.id); end if;
 return null;
end $$;
create trigger register_post after insert on public.reviews for each row execute function conversation.register();
create trigger register_post after insert on public.annotations for each row execute function conversation.register();

create table comments(
 id uuid primary key,post text not null references targets on delete cascade,
 author text not null references public.users on delete cascade,parent uuid,
 body text check(length(body) between 1 and 4000),hidden boolean not null default false,
 created_at timestamptz not null default clock_timestamp(),edited_at timestamptz,
 unique(post,id),foreign key(post,parent) references comments(post,id) on delete cascade,check(parent<>id));
create index branches on comments(post,parent,created_at,id);
create index responses on comments(author,created_at desc);
create table reactions(
 actor text references public.users on delete cascade,comment_id uuid references comments on delete cascade,
 created_at timestamptz default clock_timestamp(),primary key(actor,comment_id));
create index on reactions(comment_id);
create table marks(
 actor text references public.users on delete cascade,post text references targets on delete cascade,
 kind text check(kind in ('mute','repost')),created_at timestamptz default clock_timestamp(),primary key(actor,post,kind));
create index on marks(post,kind);
create index on marks(kind,created_at desc);
create table blocks(actor text references public.users on delete cascade,other text references public.users on delete cascade,
 primary key(actor,other),check(actor<>other));
create table reports(id uuid primary key default gen_random_uuid(),actor text references public.users on delete cascade,
 target text not null, reason text not null check(length(reason) between 1 and 500),created_at timestamptz default now(),
 outcome text,reviewer text,resolved_at timestamptz);
create unique index pending_report on reports(actor,target) where outcome is null;
create table removed(target text primary key);
create table attempts(actor text,at_time timestamptz default clock_timestamp());
create index on attempts(actor,at_time);

create function blocked(a text,b text) returns boolean language sql stable set search_path=conversation as $$
 select exists(select from blocks where (actor,other) in ((a,b),(b,a)))
$$;
create function conversation.visible(v text,owner_id text) returns boolean language sql stable set search_path=conversation,public as $$
 select not blocked(v,owner_id) and not exists(select from removed where target='account:'||owner_id)
 and exists(select from public.users u where u.id=owner_id and
 (not u.profile_private or v=owner_id or exists(select from public.follows where follower_id=v and following_id=owner_id and accepted)))
$$;
create function conversation.prevent_follow() returns trigger language plpgsql security definer set search_path=conversation as $$
begin
 if blocked(new.follower_id,new.following_id) then raise exception 'Follow unavailable'; end if;
 return new;
end $$;
create trigger check_block before insert or update on public.follows for each row execute function conversation.prevent_follow();
create view entries as
 select 'review:'||r.id as key,r.id::text id,'review'::text kind,r.user_id,r.item_id,r.text,r.created_at,r.rating,null::numeric as stamp,
 r.is_public and coalesce(j.is_public,true) as published,j.id::text journal_id,j.title journal_title,j.cover_url journal_cover
 from public.reviews r left join public.journal_items ji on ji.review_id=r.id and ji.is_native_review
 left join public.journals j on j.id=ji.journal_id
 union all select 'annotation:'||id,id::text,'annotation',user_id,track_id,text,created_at,null,"timestamp",is_public,null,null,null
 from public.annotations;
create function readable(v text) returns setof entries language sql stable as $$
 select e.* from conversation.entries e where (e.published or e.user_id=v)
 and conversation.visible(v,e.user_id) and not exists(select from conversation.removed where target=e.key)
$$;
create function comment_json(c conversation.comments,v text) returns jsonb language sql stable set search_path=conversation,public as $$
 select jsonb_build_object('id',c.id,'parent',c.parent,'created_at',c.created_at) ||
 case when c.hidden or c.body is null or blocked(v,c.author) or exists(select from removed where target='account:'||c.author)
 then jsonb_build_object('body',null) else
 jsonb_build_object('body',c.body,'author',c.author,'name',u.name,'edited',c.edited_at,
 'likes',(select count(*) from reactions where comment_id=c.id and not blocked(actor,v)),
 'liked',exists(select from reactions where comment_id=c.id and actor=v)) end
 from public.users u where u.id=c.author
$$;

-- The only exposed entry point is service-only. Actor and admin are supplied
-- by the authenticated server handler, never taken from the JSON payload.
create function public.converse(v text,q jsonb,admin boolean default false) returns jsonb
language plpgsql security definer set search_path=conversation,public as $$
declare
 op text:=q->>'op'; k text:=q->>'post'; other_id text:=q->>'other';
 cid uuid:=(q->>'comment')::uuid; msg text:=btrim(q->>'text');
 e entries; c comments; result jsonb; target_key text; enable boolean:=coalesce((q->>'enabled')::boolean,true);
begin
 if op='blockedList' and v is not null then
 return (select coalesce(jsonb_agg(jsonb_build_object('id',u.id,'name',u.name)),'[]') from blocks b join public.users u on u.id=b.other where b.actor=v);
 end if;
 if op='access' then return to_jsonb(visible(v,other_id)); end if;
 if op='thread' then
  select * into e from readable(v) where key=k;
  if not found then raise exception 'Post unavailable'; end if;
  -- Page in creation order so each parent is present before its children.
  select coalesce(jsonb_agg(comment_json(x.row_data,v) order by x.created_at,x.id),'[]') into result
  from (select t as row_data,t.created_at,t.id from comments t where post=k
    and (body is not null or exists(select from comments d where d.parent=t.id))
    and (t.created_at,t.id)>(coalesce((q->>'after')::timestamptz,'-infinity'),coalesce(cid,gen_random_uuid()))
    order by t.created_at,t.id limit 50) x;
  return jsonb_build_object('comments',result,'owner',e.user_id,'muted',exists(select from marks where post=k and actor=v and kind='mute'),
  'privateAccount',exists(select from public.users where id=v and profile_private));
 end if;
 if v is null or exists(select from removed where target='account:'||v) then raise exception 'Sign in required'; end if;
 if op='queue' and admin then
  return (select coalesce(jsonb_agg(to_jsonb(r)||jsonb_build_object('content',coalesce(
    (select body from comments where 'comment:'||id=r.target),(select text from entries where key=r.target),
    (select name from public.users where 'account:'||id=r.target)))),'[]')
   from (select * from reports where outcome is null order by created_at limit 100) r);
 elsif op='resolve' and admin then
  update reports set outcome=case when enable then 'removed' else 'dismissed' end,reviewer=v,resolved_at=now()
  where id=(q->>'id')::uuid and outcome is null returning target into target_key;
  if not found then raise exception 'Report unavailable'; end if;
  if enable then
    if target_key like 'comment:%' then update comments set hidden=true where 'comment:'||id=target_key;
    else insert into removed values(target_key) on conflict do nothing; end if;
  end if;
  return 'true';
 end if;
 perform pg_advisory_xact_lock(hashtextextended(v,0));
 delete from attempts where actor=v and at_time<now()-interval '1 minute';
 if (select count(*) from attempts where actor=v)>=40 then raise exception 'Slow down and try again shortly'; end if;
 insert into attempts(actor) values(v);
 if op='block' then
  if enable then
   insert into blocks values(v,other_id) on conflict do nothing;
   delete from public.follows where (follower_id,following_id) in ((v,other_id),(other_id,v));
  else delete from blocks where actor=v and other=other_id; end if;
  return 'true';
 elsif op='reportAccount' then
  if other_id=v or not exists(select from public.users where id=other_id) then raise exception 'Invalid account'; end if;
  insert into reports(actor,target,reason) values(v,'account:'||other_id,msg) on conflict do nothing;
  return 'true';
 end if;
 select * into e from readable(v) where key=k;
 if not found or (op<>'likePost' and nullif(btrim(e.text),'') is null) then raise exception 'Post unavailable'; end if;
 if cid is not null then
  select * into c from comments where post=k and id=cid and body is not null and not hidden and not blocked(v,author) for update;
  if not found then raise exception 'Comment unavailable'; end if;
 end if;
 if op='comment' then
  if exists(select from comments where author=v and body=msg and created_at>now()-interval '30 seconds' and id<>(q->>'id')::uuid)
  then raise exception 'Duplicate comment'; end if;
  insert into comments(id,post,parent,author,body) values((q->>'id')::uuid,k,cid,v,msg) on conflict(id) do nothing;
 elsif op='edit' and c.author=v then update comments set body=msg,edited_at=now() where id=cid;
 elsif op='delete' and c.author=v then update comments set body=null where id=cid;
 elsif op='hide' and e.user_id=v and cid is not null then update comments set hidden=true where id=cid;
 elsif op='report' then insert into reports(actor,target,reason) values(v,coalesce('comment:'||cid,k),msg) on conflict do nothing;
 elsif op='likeComment' and cid is not null then
  if enable then insert into reactions(actor,comment_id) values(v,cid) on conflict do nothing;
  else delete from reactions where actor=v and comment_id=cid; end if;
 elsif op='likePost' then
  perform pg_advisory_xact_lock(hashtextextended(k,1));
  if enable then
   insert into public.likes(user_id,target_type,target_id) select v,'review',(jsonb_populate_record(null::public.likes,jsonb_build_object('target_id',id))).target_id from public.reviews where e.kind='review' and id::text=e.id on conflict do nothing;
   insert into public.likes(user_id,target_type,target_id) select v,'annotation',(jsonb_populate_record(null::public.likes,jsonb_build_object('target_id',id))).target_id from public.annotations where e.kind='annotation' and id::text=e.id on conflict do nothing;
  else delete from public.likes where user_id=v and target_type::text=e.kind and target_id::text=e.id; end if;
  if e.kind='review' then
   update public.reviews set like_count=(select count(*) from public.likes where target_type='review' and target_id::text=e.id) where id::text=e.id;
  else
   update public.annotations set like_count=(select count(*) from public.likes where target_type='annotation' and target_id::text=e.id) where id::text=e.id;
  end if;
 elsif op in ('mute','repost') then
  if enable then
   if op='repost' and (e.user_id=v or not e.published or not visible(null,e.user_id)) then raise exception 'Repost unavailable'; end if;
   insert into marks(actor,post,kind) values(v,k,op) on conflict do nothing;
  else delete from marks where actor=v and post=k and kind=op; end if;
 else raise exception 'Action unavailable'; end if;
 return 'true';
end $$;
revoke all on function public.converse(text,jsonb,boolean) from public,anon,authenticated;
grant execute on function public.converse(text,jsonb,boolean) to service_role;
commit;
