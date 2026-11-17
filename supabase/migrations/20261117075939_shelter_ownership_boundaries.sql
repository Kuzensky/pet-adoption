-- Existing records belong to the original organization; new commands can
-- explicitly address any shelter for which the actor has a membership.
alter table public.rescue_reports add column organization_id uuid not null
  references public.organizations(id) default '00000000-0000-0000-0000-000000000001';
alter table public.role_requests add column organization_id uuid not null
  references public.organizations(id) default '00000000-0000-0000-0000-000000000001';
drop index public.one_pending_role_request;
create unique index one_pending_role_request on public.role_requests(user_id,organization_id,role) where status='pending';
create index rescue_shelter_queue on public.rescue_reports(organization_id,status,created_at);
create index requests_shelter_queue on public.role_requests(organization_id,status);
create index membership_shelter_role on public.memberships(organization_id,role,user_id);
alter table public.notifications add column organization_id uuid references public.organizations(id);
create index notifications_shelter on public.notifications(organization_id,created_at);

create function private.has_shelter_role(p_shelter uuid,p_roles text[]) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.memberships m
    where m.user_id=(select auth.uid()) and m.organization_id=p_shelter and m.role=any(p_roles));
$$;
create function private.entity_shelter(p_type text,p_id uuid) returns uuid
language sql stable security definer set search_path='' as $$
  select case p_type
    when 'animal' then (select organization_id from public.animals where id=p_id)
    when 'listing' then (select a.organization_id from public.pet_listings l join public.animals a on a.id=l.animal_id where l.id=p_id)
    when 'application' then (select a.organization_id from public.adoption_applications x join public.animals a on a.id=x.animal_id where x.id=p_id)
    when 'rescue' then (select organization_id from public.rescue_reports where id=p_id)
    when 'assignment' then (select r.organization_id from public.rescue_assignments x join public.rescue_reports r on r.id=x.report_id where x.id=p_id)
    when 'role_request' then (select organization_id from public.role_requests where id=p_id)
    when 'organization' then p_id end;
$$;
create function private.has_entity_role(p_type text,p_id uuid,p_roles text[]) returns boolean
language sql stable security definer set search_path='' as $$
  select private.has_shelter_role(private.entity_shelter(p_type,p_id),p_roles);
$$;
-- Business events establish a transaction-local shelter for notification delivery.
create or replace function private.record_event(p_type text,p_id uuid,p_previous text,p_next text,p_reason text) returns void
language plpgsql security definer set search_path='' as $$
begin
  perform set_config('pawlink.event_shelter',coalesce(private.entity_shelter(p_type,p_id)::text,''),true);
  insert into public.status_history(entity_type,entity_id,actor_id,previous_state,new_state,reason)
    values(p_type,p_id,auth.uid(),p_previous,p_next,p_reason);
  insert into public.audit_events(actor_id,action,entity_type,entity_id,metadata)
    values(auth.uid(),p_next,p_type,p_id,jsonb_build_object('previous',p_previous,'next',p_next));
end; $$;
create or replace function private.notify(p_user uuid,p_title text,p_body text) returns void
language plpgsql security definer set search_path='' as $$
declare v_id uuid;
begin
  insert into public.notifications(user_id,title,body,organization_id)
    values(p_user,p_title,p_body,nullif(current_setting('pawlink.event_shelter',true),'')::uuid) returning id into v_id;
  insert into private.notification_outbox(notification_id) values(v_id);
end; $$;
create function private.require_entity_role(p_type text,p_id uuid,p_roles text[]) returns void
language plpgsql security definer set search_path='' as $$
begin
  if not private.has_entity_role(p_type,p_id,p_roles) then
    raise exception using errcode='42501',message='You do not have permission for this shelter.';
  end if;
end; $$;
create function private.can_read_customer(p_user uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select p_user=(select auth.uid())
    or exists(select 1 from public.adoption_applications x join public.animals a on a.id=x.animal_id
      where x.adopter_id=p_user and private.has_shelter_role(a.organization_id,array['staff','admin']))
    or exists(select 1 from public.role_requests r where r.user_id=p_user and private.has_shelter_role(r.organization_id,array['staff','admin']))
    or exists(select 1 from public.rescue_reports r where r.reporter_id=p_user and private.has_shelter_role(r.organization_id,array['staff','admin']))
    or exists(select 1 from public.memberships m where m.user_id=p_user and m.role in ('staff','admin','volunteer')
      and private.has_shelter_role(m.organization_id,array['staff','admin']));
$$;
create function private.can_read_history(p_type text,p_id uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select private.has_entity_role(p_type,p_id,array['staff','admin'])
    or (p_type='application' and exists(select 1 from public.adoption_applications where id=p_id and adopter_id=(select auth.uid())))
    or (p_type='rescue' and exists(select 1 from public.rescue_reports where id=p_id and reporter_id=(select auth.uid())))
    or (p_type='assignment' and exists(select 1 from public.rescue_assignments where id=p_id and volunteer_id=(select auth.uid())
      and private.has_entity_role('assignment',p_id,array['volunteer'])));
$$;
grant execute on function private.has_shelter_role(uuid,text[]),private.has_entity_role(text,uuid,text[]),
  private.can_read_customer(uuid),private.can_read_history(text,uuid) to authenticated;

drop policy profiles_read on public.profiles;
create policy profiles_read on public.profiles for select to authenticated using(private.can_read_customer(id));
drop policy memberships_read on public.memberships;
create policy memberships_read on public.memberships for select to authenticated using(user_id=(select auth.uid()) or private.has_shelter_role(organization_id,array['staff','admin']));
drop policy requests_read on public.role_requests;
create policy requests_read on public.role_requests for select to authenticated using(user_id=(select auth.uid()) or private.has_shelter_role(organization_id,array['admin']));
drop policy animals_read on public.animals;
create policy animals_read on public.animals for select to authenticated using(private.has_shelter_role(organization_id,array['staff','admin']));
drop policy medical_read on public.medical_summaries;
create policy medical_read on public.medical_summaries for select to authenticated using(private.has_entity_role('animal',animal_id,array['staff','admin']));
drop policy listings_read on public.pet_listings;
create policy listings_read on public.pet_listings for select to authenticated using(private.has_entity_role('animal',animal_id,array['staff','admin']));
drop policy media_read on public.pet_media;
create policy media_read on public.pet_media for select to authenticated using(private.has_entity_role('listing',listing_id,array['staff','admin']));
drop policy applications_read on public.adoption_applications;
create policy applications_read on public.adoption_applications for select to authenticated using(adopter_id=(select auth.uid()) or private.has_entity_role('animal',animal_id,array['staff','admin']));
drop policy placements_read on public.placements;
create policy placements_read on public.placements for select to authenticated using(private.can_read_history('application',application_id));
drop policy rescue_read on public.rescue_reports;
create policy rescue_read on public.rescue_reports for select to authenticated using(reporter_id=(select auth.uid()) or private.has_shelter_role(organization_id,array['staff','admin']));
drop policy assignments_read on public.rescue_assignments;
create policy assignments_read on public.rescue_assignments for select to authenticated using(
  private.has_entity_role('rescue',report_id,array['staff','admin']) or
  (volunteer_id=(select auth.uid()) and private.has_entity_role('rescue',report_id,array['volunteer'])));
drop policy history_read on public.status_history;
create policy history_read on public.status_history for select to authenticated using(private.can_read_history(entity_type,entity_id));
drop policy audit_read on public.audit_events;
create policy audit_read on public.audit_events for select to authenticated using(private.has_entity_role(entity_type,entity_id,array['admin']));

create or replace function public.get_applications() returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(to_jsonb(x)||jsonb_build_object('pet_name',l.name,'shelter_id',a.organization_id,'shelter_name',o.name) order by x.created_at desc),'[]')
  from (select * from public.adoption_applications x where x.adopter_id=auth.uid()
    or private.has_entity_role('animal',x.animal_id,array['staff','admin']) order by x.created_at desc limit 100) x
  join public.pet_listings l on l.id=x.listing_id join public.animals a on a.id=x.animal_id
  join public.organizations o on o.id=a.organization_id;
$$;

-- Keep the existing state machines and locking rules, but place shelter
-- authorization before them. Old implementations cannot be called by clients.
alter function private.application_action(uuid,text,text,jsonb,timestamptz,text) rename to application_action_v1;
revoke all on function private.application_action_v1(uuid,text,text,jsonb,timestamptz,text) from public,anon,authenticated;
create function private.application_action(p_id uuid,p_action text,p_reason text,p_checklist jsonb default '{}',
  p_interview_at timestamptz default null,p_interview_details text default null) returns void
language plpgsql security definer set search_path='' as $$
begin
  if p_action <> 'withdraw' then perform private.require_entity_role('application',p_id,array['staff','admin']); end if;
  perform private.application_action_v1(p_id,p_action,p_reason,p_checklist,p_interview_at,p_interview_details);
end; $$;
alter function private.listing_action(uuid,text,text) rename to listing_action_v1;
revoke all on function private.listing_action_v1(uuid,text,text) from public,anon,authenticated;
create function private.listing_action(p_id uuid,p_action text,p_reason text) returns void
language plpgsql security definer set search_path='' as $$
begin
  perform private.require_entity_role('listing',p_id,case when p_action in ('approve','reject') then array['admin'] else array['staff','admin'] end);
  perform private.listing_action_v1(p_id,p_action,p_reason);
end; $$;
alter function private.rescue_action(uuid,text,text) rename to rescue_action_v1;
revoke all on function private.rescue_action_v1(uuid,text,text) from public,anon,authenticated;
create function private.rescue_action(p_id uuid,p_action text,p_reason text) returns void
language plpgsql security definer set search_path='' as $$
begin
  perform private.require_entity_role('rescue',p_id,array['staff','admin']);
  perform private.rescue_action_v1(p_id,p_action,p_reason);
end; $$;
alter function private.assignment_action(uuid,text,text) rename to assignment_action_v1;
revoke all on function private.assignment_action_v1(uuid,text,text) from public,anon,authenticated;
create function private.assignment_action(p_id uuid,p_action text,p_reason text) returns void
language plpgsql security definer set search_path='' as $$
begin
  perform private.require_entity_role('assignment',p_id,array['volunteer']);
  perform private.assignment_action_v1(p_id,p_action,p_reason);
end; $$;

alter function public.edit_listing(uuid,integer,jsonb,text) set schema private;
alter function private.edit_listing(uuid,integer,jsonb,text) rename to edit_listing_v1;
revoke all on function private.edit_listing_v1(uuid,integer,jsonb,text) from public,anon,authenticated;
create function public.edit_listing(p_id uuid,p_version integer,p_data jsonb,p_reason text) returns void
language plpgsql security definer set search_path='' as $$
begin
  perform private.require_entity_role('listing',p_id,array['staff','admin']);
  perform private.edit_listing_v1(p_id,p_version,p_data,p_reason);
end; $$;
grant execute on function public.edit_listing(uuid,integer,jsonb,text) to authenticated;

alter function public.update_animal_care_record(uuid,text,text,text) set schema private;
alter function private.update_animal_care_record(uuid,text,text,text) rename to update_animal_care_record_v1;
revoke all on function private.update_animal_care_record_v1(uuid,text,text,text) from public,anon,authenticated;
create function public.update_animal_care_record(p_id uuid,p_internal_notes text,p_medical_notes text,p_reason text) returns void
language plpgsql security definer set search_path='' as $$
begin
  perform private.require_entity_role('animal',p_id,array['staff','admin']);
  perform private.update_animal_care_record_v1(p_id,p_internal_notes,p_medical_notes,p_reason);
end; $$;
grant execute on function public.update_animal_care_record(uuid,text,text,text) to authenticated;

create or replace function private.can_read_pet_media(p_path text) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.pet_media m join public.pet_listings l on l.id=m.listing_id
    where m.path=p_path and (l.status='published' or private.has_entity_role('listing',l.id,array['staff','admin'])));
$$;
-- Private-file object keys start with the owning animal UUID.
drop policy medical_files_staff_read on storage.objects;
create policy medical_files_staff_read on storage.objects for select to authenticated using(
  bucket_id='private-files' and case when split_part(name,'/',1) ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
    then private.has_entity_role('animal',split_part(name,'/',1)::uuid,array['staff','admin']) else false end);

create or replace function public.get_assignment_location(p_id uuid) returns table(location_details text,latitude double precision,longitude double precision,description text)
language sql stable security definer set search_path='' as $$
  select r.location_details,r.latitude,r.longitude,r.description from public.rescue_reports r
  join public.rescue_assignments a on a.report_id=r.id
  where a.id=p_id and a.volunteer_id=auth.uid() and a.status='accepted'
    and private.has_shelter_role(r.organization_id,array['volunteer']);
$$;

create function private.actor_shelter(p_requested uuid,p_roles text[]) returns uuid
language plpgsql stable security definer set search_path='' as $$
declare v_id uuid; v_count integer;
begin
  if p_requested is not null then
    if not private.has_shelter_role(p_requested,p_roles) then raise exception using errcode='42501',message='You do not have permission for this shelter.'; end if;
    return p_requested;
  end if;
  select count(distinct organization_id),min(organization_id::text)::uuid into v_count,v_id
    from public.memberships where user_id=auth.uid() and role=any(p_roles);
  if v_count <> 1 then raise exception using errcode='42501',message='Choose an authorized shelter.'; end if;
  return v_id;
end; $$;
create or replace function public.create_animal_and_listing(p_data jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare v_shelter uuid := private.actor_shelter((p_data->>'organization_id')::uuid,array['staff','admin']);
  v_animal uuid; v_listing uuid;
begin
  insert into public.animals(organization_id,name,internal_notes,created_by)
    values(v_shelter,trim(p_data->>'name'),coalesce(p_data->>'internal_notes',''),auth.uid()) returning id into v_animal;
  insert into public.pet_listings(animal_id,name,species,breed,age_group,age_label,size,sex,description,temperament,care_requirements)
    values(v_animal,trim(p_data->>'name'),p_data->>'species',p_data->>'breed',p_data->>'age_group',p_data->>'age_label',
      p_data->>'size',p_data->>'sex',p_data->>'description',array(select jsonb_array_elements_text(coalesce(p_data->'temperament','[]'))),p_data->>'care_requirements') returning id into v_listing;
  if coalesce(p_data->>'medical_notes','') <> '' then
    insert into public.medical_summaries(animal_id,notes,updated_by) values(v_animal,p_data->>'medical_notes',auth.uid());
  end if;
  perform private.record_event('animal',v_animal,null,'in_care','Animal intake');
  perform private.record_event('listing',v_listing,null,'draft','Listing created');
  return v_listing;
end; $$;

alter function public.assign_rescue_report(uuid,uuid,text) set schema private;
alter function private.assign_rescue_report(uuid,uuid,text) rename to assign_rescue_report_v1;
revoke all on function private.assign_rescue_report_v1(uuid,uuid,text) from public,anon,authenticated;
create function public.assign_rescue_report(p_id uuid,p_volunteer_id uuid,p_safety_instructions text) returns uuid
language plpgsql security definer set search_path='' as $$
begin
  perform private.require_entity_role('rescue',p_id,array['staff','admin']);
  if not exists(select 1 from public.memberships where user_id=p_volunteer_id and role='volunteer'
    and organization_id=private.entity_shelter('rescue',p_id)) then
    raise exception using errcode='42501',message='Choose a volunteer approved by this shelter.';
  end if;
  return private.assign_rescue_report_v1(p_id,p_volunteer_id,p_safety_instructions);
end; $$;
grant execute on function public.assign_rescue_report(uuid,uuid,text) to authenticated;

alter function public.record_assignment_progress(uuid,text) set schema private;
alter function private.record_assignment_progress(uuid,text) rename to record_assignment_progress_v1;
revoke all on function private.record_assignment_progress_v1(uuid,text) from public,anon,authenticated;
create function public.record_assignment_progress(p_id uuid,p_reason text) returns void
language plpgsql security definer set search_path='' as $$
begin
  perform private.require_entity_role('assignment',p_id,array['volunteer']);
  perform private.record_assignment_progress_v1(p_id,p_reason);
end; $$;
grant execute on function public.record_assignment_progress(uuid,text) to authenticated;

drop function public.set_member_role(uuid,text,boolean,text);
create function public.set_member_role(p_user_id uuid,p_role text,p_grant boolean,p_reason text,p_shelter uuid default null) returns void
language plpgsql security definer set search_path='' as $$
declare v_shelter uuid := private.actor_shelter(p_shelter,array['admin']);
begin
  perform pg_advisory_xact_lock(hashtextextended('membership:'||v_shelter::text,0));
  if p_role not in ('volunteer','staff','admin') or length(trim(coalesce(p_reason,''))) < 5 then
    raise exception using errcode='22023',message='Choose a privileged role and provide a reason.';
  end if;
  if not p_grant and p_role='admin' and exists(select 1 from public.memberships where user_id=p_user_id and organization_id=v_shelter and role='admin')
    and (select count(*) from public.memberships where organization_id=v_shelter and role='admin') <= 1 then
    raise exception using errcode='PT409',message='The shelter must retain an administrator.';
  end if;
  if not p_grant and p_role='volunteer' and exists(select 1 from public.rescue_assignments a
    join public.rescue_reports r on r.id=a.report_id where a.volunteer_id=p_user_id and r.organization_id=v_shelter and a.status in ('offered','accepted')) then
    raise exception using errcode='PT409',message='Close active assignments before revoking volunteer access.';
  end if;
  if p_grant then insert into public.memberships(user_id,organization_id,role,approved_by)
    values(p_user_id,v_shelter,p_role,auth.uid()) on conflict do nothing;
  else delete from public.memberships where user_id=p_user_id and organization_id=v_shelter and role=p_role; end if;
  insert into public.audit_events(actor_id,action,entity_type,entity_id,metadata)
    values(auth.uid(),'membership_changed','organization',v_shelter,jsonb_build_object('user_id',p_user_id,'role',p_role,'granted',p_grant));
  perform set_config('pawlink.event_shelter',v_shelter::text,true);
  perform private.notify(p_user_id,'Access updated','Your shelter access was updated.');
end; $$;
grant execute on function public.set_member_role(uuid,text,boolean,text,uuid) to authenticated;

create or replace function public.decide_role_request(p_id uuid,p_approve boolean,p_reason text) returns void
language plpgsql security definer set search_path='' as $$
declare v public.role_requests;
begin
  perform private.require_entity_role('role_request',p_id,array['admin']);
  select * into v from public.role_requests where id=p_id for update;
  if v.status is distinct from 'pending' then raise exception using errcode='PT409',message='Request already decided.'; end if;
  if length(trim(coalesce(p_reason,''))) < 5 then raise exception using errcode='22023',message='Provide a decision reason.'; end if;
  if p_approve then insert into public.memberships(user_id,organization_id,role,approved_by)
    values(v.user_id,v.organization_id,v.role,auth.uid()) on conflict do nothing; end if;
  update public.role_requests set status=case when p_approve then 'approved' else 'rejected' end,decision_reason=p_reason where id=p_id;
  insert into public.audit_events(actor_id,action,entity_type,entity_id) values(auth.uid(),'role_request_decided','role_request',p_id);
  perform set_config('pawlink.event_shelter',v.organization_id::text,true);
  perform private.notify(v.user_id,'Volunteer request reviewed',case when p_approve then 'Your volunteer access has been approved.' else 'Your volunteer request was not approved.' end);
end; $$;

-- The upload Edge Function verifies p_actor's token before these service-only RPCs.
create or replace function public.authorize_media_upload(p_actor uuid,p_listing_id uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
  if not exists(select 1 from public.memberships where user_id=p_actor and role in ('staff','admin')
    and organization_id=private.entity_shelter('listing',p_listing_id)) then
    raise exception using errcode='42501',message='Staff access for this shelter is required.';
  end if;
  if not exists(select 1 from public.pet_listings where id=p_listing_id and status='draft') then
    raise exception using errcode='PT409',message='Photos can only be added to a draft listing.';
  end if;
  perform private.limit_action('media:'||p_actor,30,3600);
end; $$;
alter function public.attach_pet_media(uuid,uuid,text,text) set schema private;
alter function private.attach_pet_media(uuid,uuid,text,text) rename to attach_pet_media_v1;
revoke all on function private.attach_pet_media_v1(uuid,uuid,text,text) from public,anon,authenticated,service_role;
create function public.attach_pet_media(p_actor uuid,p_listing_id uuid,p_path text,p_alt text) returns uuid
language plpgsql security definer set search_path='' as $$
begin
  perform public.authorize_media_upload(p_actor,p_listing_id);
  return private.attach_pet_media_v1(p_actor,p_listing_id,p_path,p_alt);
end; $$;
grant execute on function public.attach_pet_media(uuid,uuid,text,text) to service_role;

-- The deployed Cloudinary upload path needs the same ownership check as Storage.
alter function public.attach_cloudinary_pet_media(uuid,uuid,text,text) set schema private;
alter function private.attach_cloudinary_pet_media(uuid,uuid,text,text) rename to attach_cloudinary_pet_media_v1;
revoke all on function private.attach_cloudinary_pet_media_v1(uuid,uuid,text,text) from public,anon,authenticated,service_role;
create function public.attach_cloudinary_pet_media(p_actor uuid,p_listing_id uuid,p_public_id text,p_alt text) returns uuid
language plpgsql security definer set search_path='' as $$
begin
  perform public.authorize_media_upload(p_actor,p_listing_id);
  return private.attach_cloudinary_pet_media_v1(p_actor,p_listing_id,p_public_id,p_alt);
end; $$;
revoke all on function public.attach_cloudinary_pet_media(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.attach_cloudinary_pet_media(uuid,uuid,text,text) to service_role;

drop function public.get_delivery_health();
create function public.get_delivery_health(p_shelter uuid default null) returns table(pending bigint,failed bigint,delivered bigint)
language plpgsql stable security definer set search_path='' as $$
declare v_shelter uuid := private.actor_shelter(p_shelter,array['admin']);
begin
  return query select count(*) filter(where o.delivered_at is null and o.failed_at is null),
    count(*) filter(where o.failed_at is not null),count(*) filter(where o.delivered_at is not null)
  from private.notification_outbox o join public.notifications n on n.id=o.notification_id
  where n.organization_id=v_shelter;
end; $$;
grant execute on function public.get_delivery_health(uuid) to authenticated;

alter table public.adoption_applications add column profile_snapshot jsonb not null default '{}';
create function private.require_adopter_profile(p_contact boolean default false) returns void
language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null or not exists(select 1 from public.adopter_profiles where user_id=auth.uid()
    and completed_at is not null and consent_version='2026-11-v1'
    and age is not null and city<>'' and (not p_contact or length(trim(contact))>=5)) then
    raise exception using errcode='42501',message='Complete your profile and required contact information before continuing.';
  end if;
end; $$;
create or replace function public.submit_application(p_listing_id uuid,p_answers jsonb,p_idempotency_key uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare v_listing public.pet_listings; v_animal public.animals; v_existing public.adoption_applications; v_id uuid;
begin
  perform private.require_adopter_profile();
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text||p_idempotency_key::text,0));
  select * into v_existing from public.adoption_applications where adopter_id=auth.uid() and idempotency_key=p_idempotency_key;
  if v_existing.id is not null then
    if v_existing.listing_id<>p_listing_id or v_existing.answers<>p_answers then
      raise exception using errcode='PT409',message='Idempotency key was already used for a different application.';
    end if;
    return v_existing.id;
  end if;
  perform private.limit_action('apply:'||auth.uid(),5,3600);
  if length(trim(coalesce(p_answers->>'home',''))) not between 10 and 1500
    or length(trim(coalesce(p_answers->>'experience',''))) not between 10 and 1500
    or length(trim(coalesce(p_answers->>'care_plan',''))) not between 20 and 2500
    or length(trim(coalesce(p_answers->>'contact',''))) not between 5 and 200
    or p_answers->>'consent' is distinct from 'true' then
    raise exception using errcode='22023',message='Complete your home, experience, care plan, contact, and consent.';
  end if;
  select * into v_listing from public.pet_listings where id=p_listing_id;
  select * into v_animal from public.animals where id=v_listing.animal_id for update;
  select * into v_listing from public.pet_listings where id=p_listing_id for share;
  if v_listing.id is null or v_listing.status<>'published' or v_animal.status<>'in_care' then
    raise exception using errcode='PT409',message='This pet is not currently accepting applications.';
  end if;
  insert into public.adoption_applications(animal_id,listing_id,adopter_id,answers,idempotency_key,profile_snapshot)
    values(v_animal.id,p_listing_id,auth.uid(),p_answers,p_idempotency_key,public.get_my_adopter_profile()) returning id into v_id;
  perform private.record_event('application',v_id,null,'submitted','Application submitted');
  perform private.notify(auth.uid(),'Application received','Your application for '||v_listing.name||' is ready for the shelter to review.');
  return v_id;
exception when unique_violation then raise exception using errcode='PT409',message='You already have an active application for this pet.';
end; $$;
drop function public.request_volunteer_access(text);
create function public.request_volunteer_access(p_reason text,p_shelter uuid default '00000000-0000-0000-0000-000000000001') returns void
language plpgsql security definer set search_path='' as $$
declare v_id uuid;
begin
  perform private.require_adopter_profile(true);
  perform private.limit_action('role-request:'||auth.uid(),3,86400);
  if private.has_shelter_role(p_shelter,array['volunteer']) then raise exception using errcode='PT409',message='You are already an approved volunteer at this shelter.'; end if;
  insert into public.role_requests(user_id,organization_id,reason) values(auth.uid(),p_shelter,p_reason) returning id into v_id;
  insert into public.audit_events(actor_id,action,entity_type,entity_id) values(auth.uid(),'volunteer_requested','role_request',v_id);
end; $$;
grant execute on function public.request_volunteer_access(text,uuid) to authenticated;
