begin;
-- Restrictive policies complement the existing owner/public policies. Only
-- the caller's verified auth.uid() can establish the viewer for direct reads.
create function public.social_access(owner_id text,target text default null) returns boolean
language sql stable security definer set search_path=conversation,public as $$
 select not blocked(auth.uid()::text,owner_id)
 and not exists(select from removed where removed.target in ('account:'||owner_id,$2))
$$;
create function public.social_target_access(key text) returns boolean
language sql stable security definer set search_path=conversation,public as $$
 select exists(select from readable(auth.uid()::text) e where e.key=$1)
$$;
create policy unblocked_accounts on public.users as restrictive for select to anon,authenticated
 using(public.social_access(id));
create policy visible_reviews on public.reviews as restrictive for select to anon,authenticated
 using(public.social_access(user_id,'review:'||id) and public.social_target_access('review:'||id));
create policy visible_annotations on public.annotations as restrictive for select to anon,authenticated
 using(public.social_access(user_id,'annotation:'||id));
create policy visible_likes on public.likes as restrictive for all to anon,authenticated
 using(public.social_access(user_id) and (target_type::text not in ('annotation','review')
 or public.social_target_access(target_type::text||':'||target_id)));
alter table public.journals enable row level security;
alter table public.journal_items enable row level security;
create policy journal_reader on public.journals for select to anon,authenticated using(true);
create policy journal_audience on public.journals as restrictive for select to anon,authenticated
 using(public.social_access(user_id) and (user_id=auth.uid()::text or (is_public and public.can_view_user_content(user_id))));
create policy journal_item_reader on public.journal_items for select to anon,authenticated using(true);
create policy journal_item_audience on public.journal_items as restrictive for select to anon,authenticated
 using(exists(select from public.journals j where j.id=journal_id));
commit;

-- Keep journal publication and native review visibility in one transaction.
begin;
create function conversation.journal_changes() returns trigger language plpgsql security definer set search_path=conversation,public as $$
begin
 if tg_op='DELETE' then
  delete from public.reviews r using public.journal_items ji
  where ji.journal_id=old.id and ji.is_native_review and r.id=ji.review_id and r.user_id=old.user_id;
 else
  update public.reviews r set is_public=new.is_public from public.journal_items ji
  where ji.journal_id=new.id and ji.is_native_review and r.id=ji.review_id and r.user_id=new.user_id;
 end if;
 return old;
end $$;
create trigger journal_visibility after update of is_public on public.journals for each row
 when (old.is_public is distinct from new.is_public) execute function conversation.journal_changes();
create trigger journal_cleanup before delete on public.journals for each row execute function conversation.journal_changes();
commit;
