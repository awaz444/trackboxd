begin;
lock table public.reviews in share row exclusive mode;
drop trigger if exists reviews_enforce_thread_trg on public.reviews;
drop trigger if exists reviews_sync_rating_trg on public.reviews;
alter table public.reviews add column if not exists rated_at timestamptz;
-- Earlier values were synchronized. Creation order is the only reliable history.
update public.reviews set rated_at=created_at where rated_at is null;
alter table public.reviews alter column rated_at set not null;
create index if not exists review_votes on public.reviews(item_id,user_id,rated_at desc,id desc);
create or replace function public.stamp_vote() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_op='INSERT' or old.rating is distinct from new.rating then
   new.rated_at:=clock_timestamp();
 else new.rated_at:=old.rated_at; end if;
 return new;
end $$;
drop trigger if exists stamp_vote on public.reviews;
create trigger stamp_vote before insert or update on public.reviews for each row execute function public.stamp_vote();

create or replace function public.public_votes(item text) returns table(rating numeric)
language sql stable security definer set search_path='' as $$
 select distinct on (r.user_id) r.rating::numeric
 from public.reviews r join public.users u on u.id=r.user_id
 where r.item_id=item and r.is_public and not u.profile_private
 order by r.user_id,r.rated_at desc,r.id desc
$$;
create or replace function public.recompute_item_stats(p_item text) returns void
language plpgsql security definer set search_path='' as $$
begin
 perform 1 from public.spotify_items where id=p_item for update;
 update public.spotify_items set review_count=v.n,avg_rating=coalesce(v.mean,0),last_updated=now()
 from (select count(*) n,avg(rating) mean from public.public_votes(p_item)) v where id=p_item;
end $$;
revoke execute on function public.recompute_item_stats(text) from public,anon,authenticated;
create or replace function public.refresh_profile_votes() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 perform public.recompute_item_stats(item_id) from
 (select distinct item_id from public.reviews where user_id=new.id order by item_id) items;
 return null;
end $$;
drop trigger if exists refresh_profile_votes on public.users;
create trigger refresh_profile_votes after update of profile_private on public.users
 for each row when (old.profile_private is distinct from new.profile_private) execute function public.refresh_profile_votes();
do $$ begin
 if not exists(select from pg_trigger where tgrelid='public.reviews'::regclass and tgname='reviews_refresh_stats_trg') then
 raise exception 'Missing reviews_refresh_stats_trg. Inspect prior rating migration.'; end if;
end $$;
select public.recompute_item_stats(item_id) from (select distinct item_id from public.reviews) t;
commit;
