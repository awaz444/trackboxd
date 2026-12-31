begin;
-- A SELECT policy also runs on INSERT ... RETURNING. The author's new
-- row is available in the policy, but not yet in the stable feed query.
alter policy visible_reviews on public.reviews using (
  public.social_access(user_id,'review:'||id)
  and (user_id=(select auth.uid())::text or public.social_target_access('review:'||id))
);

-- RLS on journals also applies to the authenticated Next.js cookie client.
-- Never grant a journal owner permission to attach another author's review.
create policy journal_insert on public.journals for insert to authenticated
 with check (user_id=(select auth.uid())::text);
create policy journal_update on public.journals for update to authenticated
 using (user_id=(select auth.uid())::text) with check (user_id=(select auth.uid())::text);
create policy journal_delete on public.journals for delete to authenticated
 using (user_id=(select auth.uid())::text);

create function public.owns_journal_entry(jid text,rid text,track text) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select from public.journals j where j.id::text=jid and j.user_id=auth.uid()::text)
 and (rid is null or exists(select from public.reviews r where r.id::text=rid
       and r.user_id=auth.uid()::text and r.item_id=track))
$$;
revoke execute on function public.owns_journal_entry(text,text,text) from public;
grant execute on function public.owns_journal_entry(text,text,text) to authenticated;
create policy journal_entry_insert on public.journal_items for insert to authenticated
 with check (public.owns_journal_entry(journal_id::text,review_id::text,track_id));
create policy journal_entry_update on public.journal_items for update to authenticated
 using (public.owns_journal_entry(journal_id::text,null,track_id))
 with check (public.owns_journal_entry(journal_id::text,review_id::text,track_id));
create policy journal_entry_delete on public.journal_items for delete to authenticated
 using (public.owns_journal_entry(journal_id::text,null,track_id));
-- Catalogue totals are public. Never calculate them in one viewer's session.
create function conversation.count_annotations(item text) returns void
language plpgsql security definer set search_path='' as $$
begin
 perform 1 from public.spotify_items where id=item for update;
 update public.spotify_items set annotation_count=(
   select count(*) from public.annotations a join public.users u on a.user_id=u.id
   where a.track_id=item and a.is_public and not u.profile_private
 ),last_updated=now() where id=item;
end $$;
revoke execute on function conversation.count_annotations(text) from public,anon,authenticated;

create function conversation.refresh_annotations() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if tg_table_name='users' then
   perform conversation.count_annotations(track_id) from
     (select distinct track_id from public.annotations where user_id=new.id order by track_id) t;
 else
   if tg_op<>'INSERT' then perform conversation.count_annotations(old.track_id); end if;
   if tg_op='INSERT' or (tg_op='UPDATE' and new.track_id is distinct from old.track_id) then
     perform conversation.count_annotations(new.track_id);
   end if;
 end if;
 return null;
end $$;
create trigger annotation_totals after insert or delete or update of track_id,user_id,is_public
 on public.annotations for each row execute function conversation.refresh_annotations();
create trigger profile_annotation_totals after update of profile_private on public.users
 for each row when (old.profile_private is distinct from new.profile_private)
 execute function conversation.refresh_annotations();
select conversation.count_annotations(id) from (
 select distinct track_id as id from public.annotations
 union select id from public.spotify_items where annotation_count<>0
) items;
commit;
