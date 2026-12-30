-- Disposable test DB with u (listener) and s (song).
begin;
insert into reviews(id,user_id,item_id,rating) values('jan','u','s',3),('june','u','s',5);
do $$ begin
 assert (select rating from reviews where id='jan')=3;
 assert (select avg_rating from spotify_items where id='s')=5;
 update reviews set text='Edited text' where id='jan';
 assert (select rating from public_votes('s'))=5;
 update reviews set rating=4 where id='jan';
 assert (select rating from public_votes('s'))=4;
 insert into reviews(user_id,item_id,rating,is_public) select 'u','s',1,false from generate_series(1,5);
 assert (select rating from public_votes('s'))=4;
 update users set profile_private=true where id='u';
 assert (select review_count from spotify_items where id='s')=0;
 update users set profile_private=false where id='u';
 delete from reviews where id='jan';
 assert (select rating from public_votes('s'))=5;
end $$;
rollback;
