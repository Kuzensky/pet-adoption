-- Ingress must carry the receiving shelter; no platform-named fallback.
create or replace function public.ingest_rescue_report(p_data jsonb,p_reporter_id uuid,p_rate_key text,p_payload_hash text) returns uuid
language plpgsql security definer set search_path='' as $$
declare v_id uuid;v_existing public.rescue_reports;v_shelter uuid:=(p_data->>'organization_id')::uuid;
begin
  perform private.require_open_identity(p_reporter_id);
  if p_reporter_id is null or not exists(select 1 from public.adopter_profiles where user_id=p_reporter_id
    and completed_at is not null and consent_version='2026-11-v1') then
    raise exception using errcode='42501',message='Finish your personal onboarding before sending a report.';end if;
  if v_shelter is null or not exists(select 1 from public.organizations where id=v_shelter) then
    raise exception using errcode='22023',message='Choose the shelter that should receive this report.';end if;
  if p_data->>'consent' is distinct from 'true' then
    raise exception using errcode='22023',message='Agree to share this report with the selected shelter.';end if;
  -- Private evidence uses the protected upload path, never a client-supplied URL.
  if coalesce(p_data->>'photo_public_id','')<>'' or coalesce(p_data->>'photo_data_url','')<>'' then
    raise exception using errcode='22023',message='Upload photos privately after submitting your report.';end if;
  perform pg_advisory_xact_lock(hashtextextended(p_data->>'idempotency_key',0));
  select * into v_existing from public.rescue_reports where idempotency_key=(p_data->>'idempotency_key')::uuid;
  if v_existing.id is not null then
    if v_existing.payload_hash<>p_payload_hash or v_existing.reporter_id<>p_reporter_id
      or v_existing.organization_id<>v_shelter then raise exception using errcode='PT409',message='Idempotency key already used.';end if;
    return v_existing.id;
  end if;
  perform private.limit_action('rescue:'||p_rate_key,5,3600);
  insert into public.rescue_reports(organization_id,reporter_id,reporter_name,reporter_contact,description,location_details,latitude,longitude,urgency,idempotency_key,payload_hash)
    values(v_shelter,p_reporter_id,p_data->>'reporter_name',p_data->>'reporter_contact',p_data->>'description',p_data->>'location_details',
      (p_data->>'latitude')::double precision,(p_data->>'longitude')::double precision,p_data->>'urgency',(p_data->>'idempotency_key')::uuid,p_payload_hash) returning id into v_id;
  perform private.record_event('rescue',v_id,null,'submitted','Private rescue report received');
  perform private.notify(p_reporter_id,'Report received','Your selected shelter will review your private report.');
  return v_id;
end; $$;

alter table public.role_requests add column details jsonb not null default '{}';
alter table public.role_requests add column profile_snapshot jsonb not null default '{}';
alter table public.role_requests add column client_key uuid;
create unique index role_request_retry on public.role_requests(user_id,client_key) where client_key is not null;
drop function public.request_volunteer_access(text,uuid);
create function public.request_volunteer_access(p_reason text,p_shelter uuid default null,p_details jsonb default '{}',p_key uuid default gen_random_uuid()) returns uuid
language plpgsql security definer set search_path='' as $$
declare v_id uuid;v_previous public.role_requests;
begin
  perform private.require_adopter_profile();perform private.require_open_identity(auth.uid());
  if p_shelter is null or not exists(select 1 from public.organizations where id=p_shelter) then
    raise exception using errcode='22023',message='Choose a shelter for your volunteer application.';end if;
  if p_key is null then raise exception using errcode='22023',message='A request key is required.';end if;
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text||p_key::text,0));
  select * into v_previous from public.role_requests where user_id=auth.uid() and client_key=p_key;
  if v_previous.id is not null then
    if v_previous.organization_id<>p_shelter or v_previous.reason<>p_reason or v_previous.details<>p_details then
      raise exception using errcode='PT409',message='This request key was used with different answers.';end if;
    return v_previous.id;
  end if;
  if jsonb_typeof(p_details) is distinct from 'object' or length(trim(coalesce(p_details->>'availability',''))) not between 5 and 1500
    or length(trim(coalesce(p_details->>'experience',''))) not between 10 and 2000
    or length(trim(coalesce(p_details->>'contact',''))) not between 5 and 200
    or p_details->>'consent' is distinct from 'true' then
    raise exception using errcode='22023',message='Add availability, experience, contact information, and consent.';end if;
  if private.has_shelter_role(p_shelter,array['volunteer']) then raise exception using errcode='PT409',message='You are already approved at this shelter.';end if;
  perform private.limit_action('role-request:'||auth.uid(),3,86400);
  insert into public.role_requests(user_id,organization_id,reason,details,profile_snapshot,client_key)
    values(auth.uid(),p_shelter,p_reason,p_details,public.get_my_adopter_profile(),p_key) returning id into v_id;
  insert into public.audit_events(actor_id,action,entity_type,entity_id) values(auth.uid(),'volunteer_requested','role_request',v_id);
  return v_id;
exception when unique_violation then raise exception using errcode='PT409',message='You already have a pending volunteer request at this shelter.';
end; $$;
revoke all on function public.request_volunteer_access(text,uuid,jsonb,uuid) from public,anon;
grant execute on function public.request_volunteer_access(text,uuid,jsonb,uuid) to authenticated;

-- Staff candidate lists contain approved volunteers of the active shelter only.
create function public.get_shelter_volunteers(p_shelter uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if not private.has_shelter_role(p_shelter,array['staff','admin']) then
    raise exception using errcode='42501',message='Staff access for this shelter is required.';end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'full_name',p.full_name) order by p.full_name),'[]')
    from public.profiles p join public.memberships m on m.user_id=p.id and m.organization_id=p_shelter and m.role='volunteer');
end; $$;
revoke all on function public.get_shelter_volunteers(uuid) from public,anon;
grant execute on function public.get_shelter_volunteers(uuid) to authenticated;
