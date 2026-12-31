begin;
create table conversation.picks(owner_id text references public.users on delete cascade,kind text check(kind in ('track','artist','album')),
 items jsonb not null check(jsonb_typeof(items)='array' and jsonb_array_length(items)<=4),primary key(owner_id,kind));
insert into conversation.picks
 select user_id,'track',jsonb_agg(jsonb_build_object('type','track','id',id,'name',name,'artist',artist,'coverArt',cover_url) order by n)
 from (select f.user_id,s.id,s.name,s.artist,s.cover_url,row_number() over(partition by f.user_id order by f.created_at desc,s.id) n
 from public.user_favorite_tracks f join public.spotify_items s on s.id=f.track_id) existing where n<=4 group by user_id;
create function public.social_favourites(v text,q jsonb) returns jsonb language plpgsql security definer set search_path=conversation,public as $$
declare owner text:=q->>'profile'; category text:=q->>'kind';
begin
 if not visible(v,owner) then raise exception 'Profile unavailable'; end if;
 if q?'items' then
 if v is null or v<>owner or jsonb_array_length(q->'items')>4 or
 exists(select from jsonb_array_elements(q->'items') item where item->>'type' is distinct from category or
 coalesce(item->>'id','')!~'^[a-zA-Z0-9]+$' or coalesce(item->>'coverArt','')!~'^(https://[a-zA-Z0-9.-]+/.*|)$'
 or nullif(btrim(item->>'name'),'') is null) or
 (select count(distinct item->>'id') from jsonb_array_elements(q->'items') item)<>jsonb_array_length(q->'items')
 then raise exception 'Invalid favourites'; end if;
 insert into picks values(owner,category,q->'items') on conflict(owner_id,kind) do update set items=excluded.items;
 end if;
 return (select coalesce(jsonb_object_agg(kind,items),'{}') from picks where owner_id=owner);
end $$;
revoke all on function public.social_favourites(text,jsonb) from public,anon,authenticated;
grant execute on function public.social_favourites(text,jsonb) to service_role;
revoke all on public.user_profile_responses,public.profile_prompts from public,anon,authenticated;
commit;
