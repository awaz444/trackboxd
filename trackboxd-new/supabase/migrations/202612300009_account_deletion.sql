begin;

-- Supabase Storage objects must be removed through its API before deleting
-- an auth user. Older server uploads lack owner_id and use UUID-timestamp.ext.
create function public.account_uploads(account_id uuid)
returns table(bucket text, path text)
language sql stable security definer set search_path = '' as $$
  select bucket_id, name from storage.objects
  where bucket_id in ('avatars', 'profile_images') and (
    owner_id = account_id::text or
    (owner_id is null and bucket_id = 'avatars'
     and name ~ ('^' || account_id::text || '-[0-9]+[.][a-zA-Z0-9]+$'))
  )
  order by bucket_id, name
$$;
revoke all on function public.account_uploads(uuid) from public, anon, authenticated;
grant execute on function public.account_uploads(uuid) to service_role;

-- Run in the Auth deletion transaction. Failure rolls back relational changes.
create function conversation.delete_account() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  uid text := old.id::text;
begin
  -- Replies on surviving posts would otherwise cascade with their parent.
  update conversation.comments child set parent = null
  from conversation.comments parent
  where parent.author = uid and child.parent = parent.id and child.author <> uid;

  delete from conversation.attempts where actor = uid;
  delete from public.user_profile_responses where user_id = uid;
  delete from public.user_favorite_tracks where user_id = uid;
  delete from public.follows where follower_id = uid or following_id = uid;
  delete from public.notifications where user_id = uid or source_id = uid;
  delete from public.activity where user_id = uid;
  delete from public.likes l where l.user_id = uid
    or (l.target_type = 'review' and l.target_id::text in
        (select id::text from public.reviews where user_id = uid))
    or (l.target_type = 'annotation' and l.target_id::text in
        (select id::text from public.annotations where user_id = uid));
  delete from public.journals where user_id = uid;
  delete from public.reviews where user_id = uid;
  delete from public.annotations where user_id = uid;
  delete from public.users where id = uid;
  return old;
end $$;
revoke all on function conversation.delete_account() from public, anon, authenticated;
create trigger trackboxd_account_deleted after delete on auth.users
for each row execute function conversation.delete_account();

-- A previously issued session must not recreate a profile after deletion.
create function conversation.check_profile_account() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists(select from auth.users where id = new.id::uuid for key share) then
    raise exception 'Account no longer exists';
  end if;
  return new;
end $$;
revoke all on function conversation.check_profile_account() from public, anon, authenticated;
create trigger trackboxd_profile_account before insert on public.users
for each row execute function conversation.check_profile_account();
commit;
