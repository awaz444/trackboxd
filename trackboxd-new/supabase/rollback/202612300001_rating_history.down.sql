-- Compatibility rollback. Retain rated_at and latest eligible aggregates.
-- Never restore destructive rating synchronization across historical entries.
begin;
drop trigger if exists stamp_vote on public.reviews;
alter table public.reviews alter column rated_at set default clock_timestamp();
create trigger reviews_enforce_thread_trg before insert on public.reviews
 for each row execute function public.reviews_enforce_thread();
commit;
