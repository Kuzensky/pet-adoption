alter table public.organizations
  add column opening_hours text not null default '' check(length(opening_hours)<=1000),
  add column adoption_requirements text not null default '' check(length(adoption_requirements)<=3000),
  add column adoption_process text not null default '' check(length(adoption_process)<=3000),
  add column profile_version integer not null default 1;
drop function public.get_shelters(uuid);
create function public.get_shelters(p_id uuid default null)
returns table(id uuid,name text,city text,address text,phone text,email text,description text,photo_url text,
  in_care bigint,on_hold bigint,opening_hours text,adoption_requirements text,adoption_process text,profile_version integer)
language sql stable security definer set search_path='' as $$
  select o.id,o.name,o.city,o.address,o.phone,o.email,o.description,o.photo_url,
    count(l.id) filter(where a.status='in_care'),count(l.id) filter(where a.status='on_hold'),
    o.opening_hours,o.adoption_requirements,o.adoption_process,o.profile_version
  from public.organizations o left join public.animals a on a.organization_id=o.id and a.status<>'adopted'
  left join public.pet_listings l on l.animal_id=a.id and l.status='published'
  where p_id is null or o.id=p_id group by o.id order by o.name;
$$;
revoke all on function public.get_shelters(uuid) from public;
grant execute on function public.get_shelters(uuid) to anon,authenticated;
create function public.update_shelter_profile(p_shelter uuid,p_version integer,p_data jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare o public.organizations;k text;
begin
  if not private.has_shelter_role(p_shelter,array['admin']) then
    raise exception using errcode='42501',message='Administrator access for this shelter is required.';end if;
  if jsonb_typeof(p_data) is distinct from 'object' then raise exception using errcode='22023',message='A shelter profile is required.';end if;
  for k in select jsonb_object_keys(p_data) loop
    if k not in ('name','city','address','phone','email','description','opening_hours','adoption_requirements','adoption_process')
      or jsonb_typeof(p_data->k)<>'string' then raise exception using errcode='22023',message='Use the supported public shelter fields.';end if;
  end loop;
  select * into o from public.organizations where id=p_shelter for update;
  if p_version is distinct from o.profile_version then raise exception using errcode='PT409',message='The shelter profile changed. Reload before saving.';end if;
  if length(trim(coalesce(p_data->>'name',o.name))) not between 1 and 120 then raise exception using errcode='22023',message='Enter a shelter name of up to 120 characters.';end if;
  update public.organizations set name=trim(coalesce(p_data->>'name',name)),
    city=case when p_data?'city' then nullif(trim(p_data->>'city'),'') else city end,
    address=case when p_data?'address' then nullif(trim(p_data->>'address'),'') else address end,
    phone=case when p_data?'phone' then nullif(trim(p_data->>'phone'),'') else phone end,
    email=case when p_data?'email' then nullif(trim(p_data->>'email'),'') else email end,
    description=case when p_data?'description' then nullif(trim(p_data->>'description'),'') else description end,
    opening_hours=trim(coalesce(p_data->>'opening_hours',opening_hours)),
    adoption_requirements=trim(coalesce(p_data->>'adoption_requirements',adoption_requirements)),
    adoption_process=trim(coalesce(p_data->>'adoption_process',adoption_process)),profile_version=profile_version+1 where id=p_shelter;
  insert into public.audit_events(actor_id,action,entity_type,entity_id) values(auth.uid(),'shelter_profile_updated','organization',p_shelter);
  return (select to_jsonb(s) from public.get_shelters(p_shelter) s);
end; $$;
revoke all on function public.update_shelter_profile(uuid,integer,jsonb) from public,anon;
grant execute on function public.update_shelter_profile(uuid,integer,jsonb) to authenticated;

-- Rank the complete public catalog before limiting; no private adopter traits
-- participate in this score, and no nonmatching pet is hidden from search.
create function public.get_pet_suggestions() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare profile public.adopter_profiles;
begin
  select * into profile from public.adopter_profiles where user_id=auth.uid();
  if auth.uid() is null or profile.completed_at is null then raise exception using errcode='42501',message='Complete your profile to see preference matches.';end if;
  return (with ranked as (
    select l.id,l.created_at,
      array_remove(array[case when l.species=any(profile.species) then 'species' end,
        case when l.age_group=any(profile.pet_ages) then 'age' end,case when l.size=any(profile.pet_sizes) then 'size' end],null) as matches,
      (case when l.species=any(profile.species) then 3 else 0 end+case when l.age_group=any(profile.pet_ages) then 1 else 0 end+
        case when l.size=any(profile.pet_sizes) then 1 else 0 end) as score
    from public.pet_listings l join public.animals a on a.id=l.animal_id where l.status='published' and a.status='in_care'
    order by score desc,l.created_at desc,l.id limit 6
  ) select coalesce(jsonb_agg(jsonb_build_object('pet',to_jsonb(p),'matches',r.matches) order by r.score desc,r.created_at desc,r.id),'[]')
    from ranked r cross join lateral public.get_public_pets(p_id=>r.id) p);
end; $$;
revoke all on function public.get_pet_suggestions() from public,anon;
grant execute on function public.get_pet_suggestions() to authenticated;

create function public.get_my_volunteer_work() returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('requests',(
    select coalesce(jsonb_agg(to_jsonb(r)||jsonb_build_object('shelter_name',o.name,'has_access',exists(select 1 from public.memberships m
      where m.user_id=auth.uid() and m.organization_id=r.organization_id and m.role='volunteer')) order by r.created_at desc),'[]')
    from public.role_requests r join public.organizations o on o.id=r.organization_id where r.user_id=auth.uid()),
    'assignments',(select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'report_id',a.report_id,'volunteer_id',a.volunteer_id,
      'safety_instructions',a.safety_instructions,'status',a.status,'created_at',a.created_at,'organization_id',o.id,'shelter_name',o.name) order by a.created_at desc),'[]')
      from public.rescue_assignments a join public.rescue_reports r on r.id=a.report_id join public.organizations o on o.id=r.organization_id
      where a.volunteer_id=auth.uid() and private.has_shelter_role(o.id,array['volunteer','staff','admin'])));
$$;
revoke all on function public.get_my_volunteer_work() from public,anon;
grant execute on function public.get_my_volunteer_work() to authenticated;
create function public.get_volunteer_request(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare r public.role_requests;
begin
  select * into r from public.role_requests where id=p_id;
  if r.id is null or auth.uid() is null or not(r.user_id=auth.uid() or private.has_shelter_role(r.organization_id,array['admin'])) then
    raise exception using errcode='42501',message='Volunteer request not accessible.';end if;
  return jsonb_build_object('request',to_jsonb(r),'shelter',(select jsonb_build_object('id',id,'name',name) from public.organizations where id=r.organization_id),
    'can_manage',private.has_shelter_role(r.organization_id,array['admin']),
    'has_access',exists(select 1 from public.memberships m where m.user_id=r.user_id and m.organization_id=r.organization_id and m.role='volunteer'));
end; $$;
revoke all on function public.get_volunteer_request(uuid) from public,anon;
grant execute on function public.get_volunteer_request(uuid) to authenticated;

-- Establish the exact volunteer record before the legacy decision queues its
-- notification. Existing workflow notification targets are preserved.
create or replace function private.notify(p_user uuid,p_title text,p_body text) returns void
language plpgsql security definer set search_path='' as $$
declare v_id uuid;v_type text:=nullif(current_setting('pawlink.event_type',true),'');v_target uuid:=nullif(current_setting('pawlink.event_id',true),'')::uuid;
begin
  if v_type is null or v_type not in ('application','rescue','assignment','volunteer_request') then v_type:=null;v_target:=null;end if;
  insert into public.notifications(user_id,title,body,organization_id,target_type,target_id)
    values(p_user,p_title,p_body,nullif(current_setting('pawlink.event_shelter',true),'')::uuid,v_type,v_target) returning id into v_id;
  if exists(select 1 from auth.users where id=p_user and email_confirmed_at is not null and coalesce(email,'')<>'') then
    insert into private.notification_outbox(notification_id) values(v_id);
  end if;
end; $$;
alter function public.decide_role_request(uuid,boolean,text) set schema private;
alter function private.decide_role_request(uuid,boolean,text) rename to decide_role_request_before_journey;
revoke all on function private.decide_role_request_before_journey(uuid,boolean,text) from public,anon,authenticated,service_role;
create function public.decide_role_request(p_id uuid,p_approve boolean,p_reason text) returns void
language plpgsql security definer set search_path='' as $$
begin
  perform set_config('pawlink.event_type','volunteer_request',true);perform set_config('pawlink.event_id',p_id::text,true);
  perform private.decide_role_request_before_journey(p_id,p_approve,p_reason);
end; $$;
revoke all on function public.decide_role_request(uuid,boolean,text) from public,anon;
grant execute on function public.decide_role_request(uuid,boolean,text) to authenticated;
