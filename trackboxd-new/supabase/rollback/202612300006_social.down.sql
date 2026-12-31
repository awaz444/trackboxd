-- Emergency isolation after reverting the application. Keep posts, conversations,
-- reports, favourite selections and restrictive read policies intact. Newer
-- clients must stop using these RPCs before this transaction.
begin;
revoke execute on function public.timeline(text,jsonb),public.converse(text,jsonb,boolean),
 public.social_alerts(text,jsonb),public.social_favourites(text,jsonb) from service_role;
-- Keep registration and journal triggers so new records remain consistent.
-- Re-grant those four functions to service_role to resume access.
commit;
