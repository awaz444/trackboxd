begin;
insert into reviews(id,user_id,item_id,rating,text) values('a','u','s',4,'Test'),('b','v','s',2,'Other');
do $$ declare
 p jsonb:='{"post":"review:a"}'; a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); x jsonb;
begin
 perform converse('v',p||jsonb_build_object('op','comment','id',a,'text','hello'));
 perform converse('u',p||jsonb_build_object('op','comment','id',b,'comment',a,'text','thanks'));
 x:=converse(null,p||'{"op":"thread"}'::jsonb);
 assert jsonb_array_length(x->'comments')=2;
 begin
 perform converse('w',p||jsonb_build_object('op','edit','comment',a,'text','no'));
 assert false;
 exception when raise_exception then assert sqlerrm='Action unavailable'; end;
 begin
 perform converse('w',jsonb_build_object('op','comment','post','review:b','comment',a,'id',gen_random_uuid(),'text','no'));
 assert false;
 exception when raise_exception then assert sqlerrm='Comment unavailable'; end;
 perform converse('w',p||jsonb_build_object('op','report','comment',b,'text','reason'));
 assert jsonb_array_length(converse('v','{"op":"queue"}',true))=1;
 perform converse('v',p||jsonb_build_object('op','delete','comment',a));
 assert (converse('u',p||'{"op":"thread"}'::jsonb)#>>'{comments,0,body}') is null;
 perform converse('u','{"op":"block","other":"w"}');
 assert not conversation.visible('w','u');
 assert not has_function_privilege('authenticated','public.converse(text,jsonb,boolean)','execute');
end $$;
rollback;
