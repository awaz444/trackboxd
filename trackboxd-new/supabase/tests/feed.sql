begin;
insert into reviews(id,user_id,item_id,rating,text) values('test','u','s',4,'Test');
insert into follows values('w','v',true),('w','u',false);
do $$ declare
 p jsonb:='{"post":"review:test"}'; x jsonb; y jsonb;
begin
 assert jsonb_array_length(timeline('w','{"tab":"friends"}')->'items')=0;
 perform converse('v',p||'{"op":"repost"}'::jsonb);
 perform converse('v',p||'{"op":"repost"}'::jsonb);
 assert timeline('w','{"tab":"friends"}')#>>'{items,0,by}'='Bob';
 assert timeline('w',p)->>'reposts'='1';
 perform converse('v',p||'{"op":"likePost"}'::jsonb);
 perform converse('w',p||'{"op":"likePost"}'::jsonb);
 assert exists(select from jsonb_array_elements(social_alerts('u','{}')) a where a->>'id'='like:review:test' and a->>'count'='2');
 perform converse('u',p||'{"op":"mute"}'::jsonb);
 assert not exists(select from jsonb_array_elements(social_alerts('u','{}')) a where a->>'id'='like:review:test');
 perform converse('v',p||'{"op":"repost","enabled":false}'::jsonb);
 assert jsonb_array_length(timeline('w','{"tab":"friends"}')->'items')=0;
 update reviews set is_public=false where id='test';
 assert timeline('w',p) is null;
 insert into reviews(user_id,item_id,rating,text) select 'u','s',3,'track '||n from generate_series(1,25)n;
 x:=timeline('v','{"tab":"latest"}');
 y:=timeline('v',jsonb_build_object('tab','latest','snapshot',x->>'snapshot','after',x#>>'{items,19,at}','token',x#>>'{items,19,token}'));
 assert jsonb_array_length(x->'items')=20 and jsonb_array_length(y->'items')>=5;
 assert not exists(select from jsonb_array_elements(x->'items') a,jsonb_array_elements(y->'items') b where a->>'token'=b->>'token');
end $$;
rollback;
