-- Disable the account endpoint before rollback. Deleted data cannot be restored here.
begin;
drop trigger trackboxd_profile_account on public.users;
drop function conversation.check_profile_account();
drop trigger trackboxd_account_deleted on auth.users;
drop function conversation.delete_account();
drop function public.account_uploads(uuid);
commit;
