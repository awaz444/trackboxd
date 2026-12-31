begin;
-- The November migration installs the policies and auth signup trigger.
-- Fail closed if a deployment skipped that prerequisite.
do $$
declare t text;
begin
 foreach t in array array['users','reviews','annotations','activity','follows','likes',
   'notifications','profile_prompts','spotify_items','user_favorite_tracks','user_profile_responses']
 loop
   execute format('alter table public.%I enable row level security',t);
   execute format('revoke insert, update, delete, truncate, references, trigger on public.%I from public, anon',t);
 end loop;
 if not exists(select from pg_policies where schemaname='public' and tablename='users' and policyname='users_select')
 then raise exception 'Apply 20261127120000_enable_rls_public_tables first'; end if;
end $$;

-- A table-level SELECT overrides column-level restrictions.
revoke select on public.users from public, anon, authenticated;
revoke select (email) on public.users from public, anon, authenticated;
grant select (id,name,username,image_url,created_at,updated_at,last_login,spotify_url,
              country,instagram_url,profile_private) on public.users to anon, authenticated;

-- Older permissive journal policies are combined with OR. These checks
-- must hold even when an older policy already allows the journal owner.
create policy entry_insert_guard on public.journal_items as restrictive
 for insert to authenticated
 with check (public.owns_journal_entry(journal_id::text,review_id::text,track_id));
create policy entry_update_guard on public.journal_items as restrictive
 for update to authenticated
 using (public.owns_journal_entry(journal_id::text,null,track_id))
 with check (public.owns_journal_entry(journal_id::text,review_id::text,track_id));
notify pgrst, 'reload schema';
commit;
