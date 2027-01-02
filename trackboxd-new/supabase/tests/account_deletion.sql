-- Run against a disposable migrated Supabase database with a track.
begin;
do $$
declare
  leaving uuid := gen_random_uuid();
  staying uuid := gen_random_uuid();
  item text;
  post_key text;
  first_comment uuid := gen_random_uuid();
  reply uuid := gen_random_uuid();
begin
  select id into strict item from public.spotify_items where type = 'track' limit 1;
  insert into auth.users(id,email) values
    (leaving, 'leave' || left(leaving::text,8) || '@example.test'),
    (staying, 'stay' || left(staying::text,8) || '@example.test');
  insert into public.reviews(user_id,item_id,text,rating)
    values(staying::text,item,'Surviving post',4) returning 'review:'||id::text into post_key;
  insert into conversation.comments(id,post,author,parent,body) values
    (first_comment, post_key, leaving::text, null, 'Leaving'),
    (reply, post_key, staying::text, first_comment, 'Keep this');
  delete from auth.users where id = leaving;
  if exists(select from public.users where id = leaving::text)
     or exists(select from conversation.comments where id = first_comment)
     or not exists(select from conversation.comments where id = reply and parent is null and body = 'Keep this')
  then raise exception 'Account cleanup damaged the surviving conversation'; end if;

  if has_function_privilege('authenticated','public.account_uploads(uuid)','execute')
     or has_function_privilege('anon','public.account_uploads(uuid)','execute')
  then raise exception 'Storage enumeration exposed'; end if;
end $$;
rollback;
