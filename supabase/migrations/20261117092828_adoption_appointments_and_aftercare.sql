create table public.adoption_appointments (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.adoption_applications(id),
  organization_id uuid not null references public.organizations(id),
  adopter_id uuid not null references public.profiles(id),
  kind text not null check(kind in ('interview','meet_pet','handover')),
  starts_at timestamptz not null,
  details text not null check(length(details) between 10 and 2000),
  status text not null default 'proposed' check(status in ('proposed','confirmed','reschedule_requested','declined','cancelled','completed')),
  response_note text not null default '' check(length(response_note)<=2000),
  created_by uuid not null references public.profiles(id),
  client_key uuid not null,
  client_payload jsonb not null,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(created_by,client_key)
);
create unique index one_active_adoption_appointment on public.adoption_appointments(application_id)
  where status in ('proposed','confirmed','reschedule_requested');
create index appointment_shelter_queue on public.adoption_appointments(organization_id,status,starts_at);
create index appointment_adopter_queue on public.adoption_appointments(adopter_id,starts_at);
create table public.handover_acknowledgments (
  application_id uuid primary key references public.adoption_applications(id),
  organization_id uuid not null references public.organizations(id),
  adopter_id uuid not null references public.profiles(id),
  adopter_acknowledgments jsonb not null,
  acknowledged_at timestamptz not null default now(),
  staff_acknowledgments jsonb,
  completed_by uuid references public.profiles(id),
  completed_at timestamptz
);
create index handover_shelter on public.handover_acknowledgments(organization_id);
create index handover_adopter on public.handover_acknowledgments(adopter_id);
create table public.adoption_follow_ups (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.adoption_applications(id),
  organization_id uuid not null references public.organizations(id),
  adopter_id uuid not null references public.profiles(id),
  day_number integer not null check(day_number in (7,30)),
  due_at timestamptz not null,
  update_text text not null default '' check(length(update_text)<=3000),
  needs_help boolean not null default false,
  responded_at timestamptz,
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles(id),
  response_message text not null default '' check(length(response_message)<=2000),
  version integer not null default 1,
  unique(application_id,day_number)
);
create index follow_up_shelter_queue on public.adoption_follow_ups(organization_id,due_at);
create index follow_up_adopter_queue on public.adoption_follow_ups(adopter_id,due_at);
drop function public.get_applications();
create function public.get_applications(p_shelter uuid default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if p_shelter is not null and not private.has_shelter_role(p_shelter,array['staff','admin']) then
    raise exception using errcode='42501',message='This shelter review queue is not accessible.';end if;
  return (select coalesce(jsonb_agg(to_jsonb(x)||jsonb_build_object('pet_name',l.name,'shelter_id',a.organization_id,'shelter_name',o.name) order by x.created_at desc),'[]')
    from (select x.* from public.adoption_applications x join public.animals a on a.id=x.animal_id
      where (x.adopter_id=auth.uid() or private.has_shelter_role(a.organization_id,array['staff','admin']))
      and (p_shelter is null or a.organization_id=p_shelter) order by x.created_at desc limit 100) x
    join public.pet_listings l on l.id=x.listing_id join public.animals a on a.id=x.animal_id join public.organizations o on o.id=a.organization_id);
end; $$;
revoke all on function public.get_applications(uuid) from public,anon;
grant execute on function public.get_applications(uuid) to authenticated;
do $$ declare t text;begin
  foreach t in array array['adoption_appointments','handover_acknowledgments','adoption_follow_ups'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from public,anon,authenticated',t);
    execute format('grant select on public.%I to authenticated',t);
    execute format('create policy journey_participants on public.%I for select to authenticated using(adopter_id=(select auth.uid()) or private.has_shelter_role(organization_id,array[''staff'',''admin'']))',t);
  end loop;
end $$;

create function private.application_participant(p_id uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.adoption_applications a join public.animals p on p.id=a.animal_id
    where a.id=p_id and (a.adopter_id=(select auth.uid()) or private.has_shelter_role(p.organization_id,array['staff','admin'])));
$$;
create function private.adoption_update(p_application uuid,p_body text,p_type text default 'application',p_context uuid default null) returns void
language plpgsql security definer set search_path='' as $$
declare v public.adoption_applications; v_shelter uuid;v_thread uuid;v_member uuid;v_notification uuid;
begin
  select * into v from public.adoption_applications where id=p_application;
  select organization_id into v_shelter from public.animals where id=v.animal_id;
  if v.id is null then return;end if;
  insert into public.conversations(organization_id,customer_id) values(v_shelter,v.adopter_id)
    on conflict(organization_id,customer_id) do nothing;
  select id into v_thread from public.conversations where organization_id=v_shelter and customer_id=v.adopter_id for update;
  insert into public.messages(conversation_id,sender_side,body,context_type,context_id)
    values(v_thread,'system',left(p_body,4000),p_type,coalesce(p_context,p_application));
  update public.conversations set updated_at=clock_timestamp() where id=v_thread;
  for v_member in select v.adopter_id union select user_id from public.memberships
    where organization_id=v_shelter and role in ('staff','admin') loop
    if v_member is distinct from auth.uid() then
      insert into public.notifications(user_id,organization_id,title,body,target_type,target_id)
        values(v_member,v_shelter,'Adoption journey update',left(p_body,500),'application',p_application) returning id into v_notification;
      if exists(select 1 from auth.users where id=v_member and email_confirmed_at is not null and coalesce(email,'')<>'') then
        insert into private.notification_outbox(notification_id) values(v_notification);
      end if;
    end if;
  end loop;
end; $$;

-- Application events keep their existing history/audit contract and also put a
-- factual update into the owning shelter's conversation, even when paused.
create or replace function private.record_event(p_type text,p_id uuid,p_previous text,p_next text,p_reason text) returns void
language plpgsql security definer set search_path='' as $$
begin
  perform set_config('pawlink.event_shelter',coalesce(private.entity_shelter(p_type,p_id)::text,''),true);
  insert into public.status_history(entity_type,entity_id,actor_id,previous_state,new_state,reason)
    values(p_type,p_id,auth.uid(),p_previous,p_next,p_reason);
  insert into public.audit_events(actor_id,action,entity_type,entity_id,metadata)
    values(auth.uid(),p_next,p_type,p_id,jsonb_build_object('previous',p_previous,'next',p_next));
  if p_type='application' then
    if p_next in ('rejected','withdrawn','placement_failed','placement_completed') then
      update public.adoption_appointments set status=case when p_next='placement_completed' and kind='handover' then 'completed' else 'cancelled' end,
        response_note='Application '||replace(p_next,'_',' ')||'.',version=version+1,updated_at=now()
        where application_id=p_id and status in ('proposed','confirmed','reschedule_requested');
    end if;
    perform private.adoption_update(p_id,'Application '||replace(p_next,'_',' ')||': '||p_reason);
  end if;
end; $$;

create function public.propose_adoption_appointment(p_application uuid,p_kind text,p_starts_at timestamptz,p_details text,p_key uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v public.adoption_applications;v_existing public.adoption_appointments;v_payload jsonb;
  v_shelter uuid;v_id uuid;
begin
  perform private.require_entity_role('application',p_application,array['staff','admin']);
  if p_key is null then raise exception using errcode='22023',message='An appointment retry key is required.';end if;
  v_payload:=jsonb_build_object('application',p_application,'kind',p_kind,'starts_at',p_starts_at,'details',p_details);
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text||p_key::text,0));
  select * into v_existing from public.adoption_appointments where created_by=auth.uid() and client_key=p_key;
  if v_existing.id is not null then
    if v_existing.client_payload is distinct from v_payload then raise exception using errcode='PT409',message='Appointment retry changed.';end if;
    return to_jsonb(v_existing)-'client_payload';
  end if;
  select * into v from public.adoption_applications where id=p_application;
  perform 1 from public.animals where id=v.animal_id for update;
  select * into v from public.adoption_applications where id=p_application for update;
  if p_kind is null or p_kind not in ('interview','meet_pet','handover') or p_starts_at is null or p_starts_at<=now()
    or length(trim(coalesce(p_details,''))) not between 10 and 2000 then
    raise exception using errcode='22023',message='Choose an appointment type, future local time, and meeting instructions.';
  end if;
  if (p_kind='handover' and v.status<>'approved') or (p_kind<>'handover' and v.status not in ('under_review','interview')) then
    raise exception using errcode='PT409',message='This application is not ready for that appointment.';
  end if;
  v_shelter:=private.entity_shelter('application',p_application);
  if p_kind<>'handover' then
    if v.status='under_review' then
      perform private.application_action(p_application,'schedule_interview','Meeting proposed by the shelter','{}',p_starts_at,p_details);
    else
      update public.adoption_applications set interview_at=p_starts_at,interview_details=trim(p_details),updated_at=now() where id=p_application;
    end if;
  end if;
  update public.adoption_appointments set status='cancelled',response_note='Replaced by a new shelter proposal.',version=version+1,updated_at=now()
    where application_id=p_application and status in ('proposed','confirmed','reschedule_requested');
  insert into public.adoption_appointments(application_id,organization_id,adopter_id,kind,starts_at,details,created_by,client_key,client_payload)
    values(p_application,v_shelter,v.adopter_id,p_kind,p_starts_at,trim(p_details),auth.uid(),p_key,v_payload) returning id into v_id;
  perform private.adoption_update(p_application,'The shelter proposed a '||replace(p_kind,'_',' ')||' appointment. Please review the time and instructions.','appointment',v_id);
  insert into public.audit_events(actor_id,action,entity_type,entity_id) values(auth.uid(),'appointment_proposed','application',p_application);
  return (select to_jsonb(a)-'client_payload' from public.adoption_appointments a where id=v_id);
end; $$;

create function public.respond_adoption_appointment(p_id uuid,p_version integer,p_response text,p_note text default '') returns void
language plpgsql security definer set search_path='' as $$
declare v public.adoption_appointments;v_next text;
begin
  select * into v from public.adoption_appointments where id=p_id;
  if v.id is null or v.adopter_id is distinct from auth.uid() then raise exception using errcode='42501',message='Appointment not accessible.';end if;
  perform 1 from public.animals a join public.adoption_applications x on x.animal_id=a.id where x.id=v.application_id for update of a;
  perform 1 from public.adoption_applications where id=v.application_id for update;
  select * into v from public.adoption_appointments where id=p_id for update;
  if p_version is distinct from v.version or v.status not in ('proposed','confirmed') then
    raise exception using errcode='PT409',message='The appointment changed. Refresh before responding.';end if;
  if v.starts_at<=now() then raise exception using errcode='PT409',message='This appointment time has passed. Ask the shelter for a new time.';end if;
  v_next:=case p_response when 'confirm' then 'confirmed' when 'decline' then 'declined' when 'request_reschedule' then 'reschedule_requested' end;
  if v_next is null or length(coalesce(p_note,''))>2000 or (p_response<>'confirm' and length(trim(coalesce(p_note,'')))<5) then
    raise exception using errcode='22023',message='Choose a response and explain a decline or reschedule request.';end if;
  update public.adoption_appointments set status=v_next,response_note=trim(coalesce(p_note,'')),version=version+1,updated_at=now() where id=p_id;
  perform private.adoption_update(v.application_id,'Appointment '||replace(v_next,'_',' ')||case when trim(coalesce(p_note,''))<>'' then ': '||trim(p_note) else '.' end,'appointment',p_id);
end; $$;
create function public.finish_adoption_appointment(p_id uuid,p_version integer,p_action text,p_note text) returns void
language plpgsql security definer set search_path='' as $$
declare v public.adoption_appointments;
begin
  select * into v from public.adoption_appointments where id=p_id;
  perform private.require_entity_role('application',v.application_id,array['staff','admin']);
  perform 1 from public.animals a join public.adoption_applications x on x.animal_id=a.id where x.id=v.application_id for update of a;
  perform 1 from public.adoption_applications where id=v.application_id for update;
  select * into v from public.adoption_appointments where id=p_id for update;
  if p_version is distinct from v.version or (p_action='completed' and v.status<>'confirmed')
    or (p_action='cancelled' and v.status not in ('proposed','confirmed','reschedule_requested')) then
    raise exception using errcode='PT409',message='The appointment changed. Refresh before updating it.';end if;
  if p_action is null or p_action not in ('completed','cancelled') or length(trim(coalesce(p_note,''))) not between 5 and 2000 then
    raise exception using errcode='22023',message='Choose complete or cancel and provide a note.';end if;
  update public.adoption_appointments set status=p_action,response_note=trim(p_note),version=version+1,updated_at=now() where id=p_id;
  perform private.adoption_update(v.application_id,'Appointment '||p_action||': '||trim(p_note),'appointment',p_id);
end; $$;

-- Keep the existing scheduling endpoint useful: it advances the explicit review
-- workflow and creates a proposal; it does not mark the appointment confirmed.
create or replace function public.schedule_application_interview(p_id uuid,p_reason text,p_interview_at timestamptz,p_interview_details text) returns void
language plpgsql security definer set search_path='' as $$
begin
  perform private.application_action(p_id,'schedule_interview',p_reason,'{}',p_interview_at,p_interview_details);
  perform public.propose_adoption_appointment(p_id,'interview',p_interview_at,p_interview_details,gen_random_uuid());
end; $$;

create function public.acknowledge_adoption_handover(p_application uuid,p_acknowledgments jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare v public.adoption_applications;v_shelter uuid;
begin
  select * into v from public.adoption_applications where id=p_application for update;
  if v.id is null or v.adopter_id is distinct from auth.uid() then raise exception using errcode='42501',message='Application not accessible.';end if;
  if v.status<>'approved' then raise exception using errcode='PT409',message='The shelter must approve your application before handover.';end if;
  if p_acknowledgments is null or not(p_acknowledgments @> '{"care_received":true,"support_understood":true,"ready_for_handover":true}') then
    raise exception using errcode='22023',message='Review the care information, shelter support, and readiness for handover.';end if;
  v_shelter:=private.entity_shelter('application',p_application);
  insert into public.handover_acknowledgments(application_id,organization_id,adopter_id,adopter_acknowledgments)
    values(p_application,v_shelter,v.adopter_id,p_acknowledgments) on conflict(application_id) do nothing;
  if found then perform private.adoption_update(p_application,'The adopter acknowledged the care information and is ready for handover.');end if;
end; $$;
drop function public.complete_placement(uuid,text);
create function public.complete_placement(p_id uuid,p_reason text,p_acknowledgments jsonb default '{}') returns void
language plpgsql security definer set search_path='' as $$
declare v public.adoption_applications;v_shelter uuid;v_completed timestamptz;
begin
  perform private.require_entity_role('application',p_id,array['staff','admin']);
  -- Match the existing state machine's animal/application lock order.
  select * into v from public.adoption_applications where id=p_id;
  perform 1 from public.animals where id=v.animal_id for update;
  select * into v from public.adoption_applications where id=p_id for update;
  if p_acknowledgments is null or not(p_acknowledgments @> '{"identity_checked":true,"care_discussed":true,"records_shared":true,"adopter_acknowledged":true}') then
    raise exception using errcode='22023',message='Confirm identity, care discussion, shared records, and adopter acknowledgment.';end if;
  if not exists(select 1 from public.handover_acknowledgments where application_id=p_id and acknowledged_at is not null) then
    raise exception using errcode='PT409',message='The adopter must acknowledge handover in their journey first.';end if;
  perform private.application_action(p_id,'complete_placement',p_reason);
  select completed_at into v_completed from public.placements where application_id=p_id;
  v_shelter:=private.entity_shelter('application',p_id);
  update public.handover_acknowledgments set staff_acknowledgments=p_acknowledgments,completed_by=auth.uid(),completed_at=v_completed where application_id=p_id;
  update public.adoption_appointments set status='cancelled',response_note='Adoption completed; this appointment is no longer needed.',version=version+1,updated_at=now()
    where application_id=p_id and status in ('proposed','confirmed','reschedule_requested');
  insert into public.adoption_follow_ups(application_id,organization_id,adopter_id,day_number,due_at)
    values(p_id,v_shelter,v.adopter_id,7,v_completed+interval '7 days'),(p_id,v_shelter,v.adopter_id,30,v_completed+interval '30 days');
  perform private.adoption_update(p_id,'Adoption completed. Your shelter will check in after 7 and 30 days; you can message the team any time for support.');
end; $$;

create function public.submit_adoption_follow_up(p_id uuid,p_version integer,p_update text,p_needs_help boolean) returns void
language plpgsql security definer set search_path='' as $$
declare v public.adoption_follow_ups;
begin
  select * into v from public.adoption_follow_ups where id=p_id for update;
  if v.id is null or v.adopter_id is distinct from auth.uid() then raise exception using errcode='42501',message='Follow-up not accessible.';end if;
  if p_version is distinct from v.version then raise exception using errcode='PT409',message='The follow-up changed. Refresh before submitting.';end if;
  if v.due_at>now() then raise exception using errcode='PT409',message='This check-in is not due yet. You can message the shelter for support now.';end if;
  if length(trim(coalesce(p_update,''))) not between 10 and 3000 or p_needs_help is null then
    raise exception using errcode='22023',message='Tell the shelter how your pet is settling in (10–3000 characters).';end if;
  update public.adoption_follow_ups set update_text=trim(p_update),needs_help=p_needs_help,responded_at=now(),reviewed_at=null,reviewed_by=null,response_message='',version=version+1 where id=p_id;
  perform private.adoption_update(v.application_id,'The adopter shared their day '||v.day_number||' check-in'||case when p_needs_help then ' and requested support.' else '.' end);
end; $$;
create function public.review_adoption_follow_up(p_id uuid,p_version integer,p_response text) returns void
language plpgsql security definer set search_path='' as $$
declare v public.adoption_follow_ups;
begin
  select * into v from public.adoption_follow_ups where id=p_id;
  perform private.require_entity_role('application',v.application_id,array['staff','admin']);
  select * into v from public.adoption_follow_ups where id=p_id for update;
  if p_version is distinct from v.version or v.responded_at is null then raise exception using errcode='PT409',message='Refresh the submitted check-in before reviewing it.';end if;
  if length(trim(coalesce(p_response,''))) not between 5 and 2000 then raise exception using errcode='22023',message='Add a response the adopter can read.';end if;
  update public.adoption_follow_ups set reviewed_at=now(),reviewed_by=auth.uid(),response_message=trim(p_response),version=version+1 where id=p_id;
  perform private.adoption_update(v.application_id,'The shelter reviewed your day '||v.day_number||' check-in: '||trim(p_response));
end; $$;

create function public.get_adoption_journey(p_application uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if not private.application_participant(p_application) then raise exception using errcode='42501',message='Application not accessible.';end if;
  return (select jsonb_build_object('application',to_jsonb(a)||jsonb_build_object('pet_name',l.name,'care_requirements',l.care_requirements,'shelter_id',p.organization_id,'shelter_name',o.name),
    'appointments',(select coalesce(jsonb_agg(to_jsonb(m)-'client_payload' order by m.starts_at desc),'[]') from public.adoption_appointments m where m.application_id=a.id),
    'handover',(select to_jsonb(h) from public.handover_acknowledgments h where h.application_id=a.id),
    'follow_ups',(select coalesce(jsonb_agg(to_jsonb(f) order by f.day_number),'[]') from public.adoption_follow_ups f where f.application_id=a.id),
    'history',(select coalesce(jsonb_agg(to_jsonb(s) order by s.created_at,s.id),'[]') from public.status_history s where s.entity_type='application' and s.entity_id=a.id))
    from public.adoption_applications a join public.pet_listings l on l.id=a.listing_id
    join public.animals p on p.id=a.animal_id join public.organizations o on o.id=p.organization_id where a.id=p_application);
end; $$;
create function public.get_adoption_tasks(p_shelter uuid default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if p_shelter is not null and not private.has_shelter_role(p_shelter,array['staff','admin']) then
    raise exception using errcode='42501',message='This shelter workspace is not accessible.';end if;
  return jsonb_build_object('appointments',(select coalesce(jsonb_agg(to_jsonb(q) order by q.starts_at),'[]') from
    (select m.id,m.application_id,m.organization_id,m.kind,m.starts_at,m.status,l.name as pet_name,o.name as shelter_name
      from public.adoption_appointments m join public.adoption_applications a on a.id=m.application_id
      join public.pet_listings l on l.id=a.listing_id join public.organizations o on o.id=m.organization_id
      where case when p_shelter is null then m.adopter_id=auth.uid() else m.organization_id=p_shelter end
      and m.status in ('proposed','confirmed','reschedule_requested') order by m.starts_at limit 100) q),
    'follow_ups',(select coalesce(jsonb_agg(to_jsonb(q) order by q.due_at),'[]') from
    (select f.id,f.application_id,f.organization_id,f.day_number,f.due_at,f.responded_at,f.reviewed_at,f.needs_help,
      l.name as pet_name,o.name as shelter_name from public.adoption_follow_ups f
      join public.adoption_applications a on a.id=f.application_id join public.pet_listings l on l.id=a.listing_id
      join public.organizations o on o.id=f.organization_id
      where case when p_shelter is null then f.adopter_id=auth.uid() else f.organization_id=p_shelter end
      and f.reviewed_at is null order by f.due_at limit 100) q));
end; $$;

-- Add appointment links to message validation without weakening any existing
-- pet/application/report context authorization.
alter function private.validate_message_context(uuid,uuid,text,uuid) rename to validate_message_context_before_appointments;
create function private.validate_message_context(p_shelter uuid,p_customer uuid,p_type text,p_id uuid) returns void
language plpgsql stable security definer set search_path='' as $$
begin
  if p_type='appointment' then
    if not exists(select 1 from public.adoption_appointments where id=p_id and organization_id=p_shelter and adopter_id=p_customer) then
      raise exception using errcode='42501',message='Appointment context not accessible.';end if;
  else perform private.validate_message_context_before_appointments(p_shelter,p_customer,p_type,p_id);end if;
end; $$;
alter function private.message_dto(public.messages) rename to message_dto_before_appointments;
create function private.message_dto(p_message public.messages) returns jsonb
language sql stable security definer set search_path='' as $$
  select private.message_dto_before_appointments(p_message)||case when p_message.context_type='appointment' then
    jsonb_build_object('context_application_id',(select application_id from public.adoption_appointments where id=p_message.context_id),
      'context_name',(select l.name||' appointment' from public.adoption_appointments m
      join public.adoption_applications a on a.id=m.application_id join public.pet_listings l on l.id=a.listing_id where m.id=p_message.context_id))
    else '{}'::jsonb end;
$$;
do $$ declare f text;begin
  foreach f in array array['propose_adoption_appointment','respond_adoption_appointment','finish_adoption_appointment',
    'acknowledge_adoption_handover','complete_placement','submit_adoption_follow_up','review_adoption_follow_up','get_adoption_journey','get_adoption_tasks'] loop
    execute format('revoke all on function public.%I from public,anon',f);
    execute format('grant execute on function public.%I to authenticated',f);
  end loop;
  if exists(select 1 from pg_publication where pubname='supabase_realtime') then
    foreach f in array array['adoption_appointments','adoption_follow_ups','adoption_applications'] loop
      if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename=f) then
        execute format('alter publication supabase_realtime add table public.%I',f);
      end if;
    end loop;
  end if;
end $$;
