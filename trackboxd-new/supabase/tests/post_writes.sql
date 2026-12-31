begin;
create policy test_review_writer on reviews for insert to authenticated with check (user_id=auth.uid());
grant insert on reviews,journals,journal_items to authenticated;
grant update,delete on journals,journal_items to authenticated;
insert into reviews(id,user_id,item_id,rating,text) values('foreign','u','s',4,'Another author');
set local role authenticated;
set local app.actor='v';
do $$declare saved text;
begin
 insert into reviews(id,user_id,item_id,rating,text) values('mine','v','s',4,'New review') returning id into saved;
 assert saved='mine';
 insert into journals(id,title,user_id,is_public) values('j','Diary','v',false) returning id into saved;
 assert saved='j';
 insert into journal_items values('mine','j',false,'s') returning review_id into saved;
 assert saved='mine';
 begin
   insert into journal_items values('foreign','j',false,'s');
   raise exception 'Attached another author''s review on insert';
 exception when insufficient_privilege then null;
 end;
 begin
   update journal_items set review_id='foreign' where journal_id='j';
   raise exception 'Attached another author''s review';
 exception when insufficient_privilege then null;
 end;
 begin
   insert into journal_items values('mine','j',false,'other');
   raise exception 'Attached a review of another track';
 exception when insufficient_privilege then null;
 end;
end $$;
set local app.actor='u';
do $$begin
 assert not exists(select from journals where id='j');
 assert not exists(select from journal_items where journal_id='j');
 delete from journals where id='j';
 assert not found;
end $$;
reset role;
do $$begin
 insert into annotations(id,user_id,track_id,text,"timestamp",is_public)
 values('public','v','s','Great opening',1,true),('private','v','s','Another note',2,false);
 assert (select annotation_count=1 from spotify_items where id='s');
 update users set profile_private=true where id='v';
 assert (select annotation_count=0 from spotify_items where id='s');
 update users set profile_private=false where id='v';
 update annotations set is_public=true where id='private';
 assert (select annotation_count=2 from spotify_items where id='s');
 delete from annotations where user_id='v';
 assert (select annotation_count=0 from spotify_items where id='s');
end $$;
rollback;
