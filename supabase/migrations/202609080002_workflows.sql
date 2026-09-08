create function public.create_animal_and_listing(p_data jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_animal uuid; v_listing uuid;
begin
  perform private.require_role(array['staff','admin']);
  insert into public.animals(name, internal_notes, created_by)
    values(trim(p_data->>'name'), coalesce(p_data->>'internal_notes',''), auth.uid()) returning id into v_animal;
  insert into public.pet_listings(animal_id, name, species, breed, age_group, age_label, size, sex, description, temperament, care_requirements)
    values(v_animal, trim(p_data->>'name'), p_data->>'species', p_data->>'breed', p_data->>'age_group', p_data->>'age_label', p_data->>'size', p_data->>'sex', p_data->>'description',
      array(select jsonb_array_elements_text(coalesce(p_data->'temperament','[]'))), p_data->>'care_requirements') returning id into v_listing;
  if coalesce(p_data->>'medical_notes','') <> '' then
    insert into public.medical_summaries(animal_id, notes, updated_by) values(v_animal, p_data->>'medical_notes', auth.uid());
  end if;
  perform private.record_event('animal', v_animal, null, 'in_care', 'Animal intake');
  perform private.record_event('listing', v_listing, null, 'draft', 'Listing created');
  return v_listing;
end; $$;

create function public.edit_listing(p_id uuid, p_version integer, p_data jsonb, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.pet_listings;
begin
  perform private.require_role(array['staff','admin']);
  select * into v from public.pet_listings where id = p_id for update;
  if v.id is null then raise exception using errcode='PT404', message='Listing not found.'; end if;
  if v.version <> p_version or v.status not in ('draft','rejected','published') then raise exception using errcode='PT409', message='Listing changed. Refresh before editing.'; end if;
  if length(trim(coalesce(p_reason,''))) < 5 then raise exception using errcode='22023', message='Explain the listing change.'; end if;
  update public.pet_listings set name = p_data->>'name', species = p_data->>'species', breed = p_data->>'breed', age_group = p_data->>'age_group', age_label = p_data->>'age_label', size = p_data->>'size', sex = p_data->>'sex', description = p_data->>'description', temperament = array(select jsonb_array_elements_text(p_data->'temperament')), care_requirements = p_data->>'care_requirements', status = 'draft', version = version + 1, rejection_reason = null, published_at = null where id = p_id;
  perform private.record_event('listing', p_id, v.status, 'draft', p_reason);
end; $$;

create function private.listing_action(p_id uuid, p_action text, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.pet_listings; v_next text;
begin
  if p_action in ('approve','reject') then perform private.require_role(array['admin']);
  else perform private.require_role(array['staff','admin']); end if;
  select * into v from public.pet_listings where id = p_id for update;
  if v.id is null then raise exception using errcode='PT404', message='Listing not found.'; end if;
  v_next := case
    when p_action='submit' and v.status='draft' then 'pending_review'
    when p_action='approve' and v.status='pending_review' then 'published'
    when p_action='reject' and v.status='pending_review' then 'rejected'
    when p_action='revise' and v.status='rejected' then 'draft'
    when p_action='archive' and v.status='published' then 'archived' end;
  if v_next is null then raise exception using errcode='PT409', message='This listing action is no longer available.'; end if;
  if p_action in ('approve','submit') and not exists(select 1 from public.pet_media where listing_id=p_id) then
    raise exception using errcode='22023', message='Add at least one photo before review.';
  end if;
  if length(trim(coalesce(p_reason,''))) < 5 then raise exception using errcode='22023', message='A reason of at least 5 characters is required.'; end if;
  update public.pet_listings set status=v_next, version=version+1,
    rejection_reason=case when v_next='rejected' then p_reason else null end,
    published_at=case when v_next='published' then now() else published_at end where id=p_id;
  perform private.record_event('listing', p_id, v.status, v_next, p_reason);
end; $$;
create function public.submit_listing_for_review(p_id uuid, p_reason text default 'Ready for review') returns void language sql security definer set search_path='' as $$ select private.listing_action(p_id,'submit',p_reason); $$;
create function public.approve_listing(p_id uuid, p_reason text) returns void language sql security definer set search_path='' as $$ select private.listing_action(p_id,'approve',p_reason); $$;
create function public.reject_listing(p_id uuid, p_reason text) returns void language sql security definer set search_path='' as $$ select private.listing_action(p_id,'reject',p_reason); $$;
create function public.revise_listing(p_id uuid, p_reason text) returns void language sql security definer set search_path='' as $$ select private.listing_action(p_id,'revise',p_reason); $$;
create function public.archive_listing(p_id uuid, p_reason text) returns void language sql security definer set search_path='' as $$ select private.listing_action(p_id,'archive',p_reason); $$;

create function public.submit_application(p_listing_id uuid, p_answers jsonb, p_idempotency_key uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_listing public.pet_listings; v_animal public.animals; v_existing public.adoption_applications; v_id uuid;
begin
  perform private.require_verified();
  -- Serializes retries before rate limiting; the partial unique index is the final duplicate guard.
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text || p_idempotency_key::text, 0));
  select * into v_existing from public.adoption_applications where adopter_id=auth.uid() and idempotency_key=p_idempotency_key;
  if v_existing.id is not null then
    if v_existing.listing_id<>p_listing_id or v_existing.answers<>p_answers then raise exception using errcode='PT409',message='Idempotency key was already used for a different application.'; end if;
    return v_existing.id;
  end if;
  perform private.limit_action('apply:'||auth.uid(), 5, 3600);
  if length(trim(coalesce(p_answers->>'home',''))) not between 10 and 1500
    or length(trim(coalesce(p_answers->>'experience',''))) not between 10 and 1500
    or length(trim(coalesce(p_answers->>'care_plan',''))) not between 20 and 2500
    or length(trim(coalesce(p_answers->>'contact',''))) not between 5 and 200
    or p_answers->>'consent' is distinct from 'true' then
    raise exception using errcode='22023', message='Complete your home, experience, care plan, contact, and consent.';
  end if;
  select * into v_listing from public.pet_listings where id=p_listing_id;
  select * into v_animal from public.animals where id=v_listing.animal_id for update;
  -- Re-read listing after acquiring the animal lock used by placements.
  select * into v_listing from public.pet_listings where id=p_listing_id for share;
  if v_listing.id is null or v_listing.status<>'published' or v_animal.status<>'in_care' then
    raise exception using errcode='PT409', message='This pet is not currently accepting applications.';
  end if;
  insert into public.adoption_applications(animal_id,listing_id,adopter_id,answers,idempotency_key)
    values(v_animal.id,p_listing_id,auth.uid(),p_answers,p_idempotency_key) returning id into v_id;
  perform private.record_event('application',v_id,null,'submitted','Application submitted');
  perform private.notify(auth.uid(),'Application received','Your application for '||v_listing.name||' is ready for our team to review.');
  return v_id;
exception when unique_violation then raise exception using errcode='PT409',message='You already have an active application for this pet.';
end; $$;

create function private.application_action(p_id uuid, p_action text, p_reason text, p_checklist jsonb default '{}', p_interview_at timestamptz default null, p_interview_details text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.adoption_applications; v_animal public.animals; v_next text; v_other public.adoption_applications; v_listing public.pet_listings;
begin
  if auth.uid() is null then raise exception using errcode='42501',message='Sign in to continue.'; end if;
  if p_action<>'withdraw' then perform private.require_role(array['staff','admin']); end if;
  -- Always lock animal first, then application: serializes competing approvals and avoids deadlocks.
  select * into v from public.adoption_applications where id=p_id;
  if v.id is null or (p_action='withdraw' and v.adopter_id<>auth.uid()) then raise exception using errcode='42501',message='Application not accessible.'; end if;
  select * into v_animal from public.animals where id=v.animal_id for update;
  select * into v from public.adoption_applications where id=p_id for update;
  v_next := case
    when p_action='start_review' and v.status='submitted' then 'under_review'
    when p_action='schedule_interview' and v.status in ('under_review','interview') then 'interview'
    when p_action='approve' and v.status='interview' then 'approved'
    when p_action='reject' and v.status in ('submitted','under_review','interview') then 'rejected'
    when p_action='withdraw' and v.status in ('submitted','under_review','interview','approved') then 'withdrawn'
    when p_action='complete_placement' and v.status='approved' then 'placement_completed'
    when p_action='fail_placement' and v.status='approved' then 'placement_failed' end;
  if v_next is null then raise exception using errcode='PT409',message='This application action is no longer available.'; end if;
  if length(trim(coalesce(p_reason,''))) not between 5 and 2000 then raise exception using errcode='22023',message='Provide a reason between 5 and 2000 characters.'; end if;
  if p_action='schedule_interview' and (p_interview_at is null or p_interview_at<=now() or length(trim(coalesce(p_interview_details,'')))<10) then
    raise exception using errcode='22023',message='Provide a future interview time and meeting instructions.';
  end if;
  if p_action='approve' then
    if not (p_checklist @> '{"home_reviewed":true,"care_discussed":true,"consent_confirmed":true,"interview_completed":true}') then
      raise exception using errcode='22023',message='Complete all four human-review checklist items.';
    end if;
    if v_animal.status<>'in_care' then raise exception using errcode='PT409',message='Another application already holds this animal.'; end if;
    update public.animals set status='on_hold' where id=v.animal_id;
    perform private.record_event('animal',v.animal_id,v_animal.status,'on_hold','Application approved; awaiting handover');
  elsif v.status='approved' and p_action in ('withdraw','fail_placement') then
    update public.animals set status='in_care' where id=v.animal_id;
    perform private.record_event('animal',v.animal_id,v_animal.status,'in_care','Reservation released');
  elsif p_action='complete_placement' then
    if v_animal.status<>'on_hold' then raise exception using errcode='PT409',message='Animal is not reserved.'; end if;
    insert into public.placements(application_id,animal_id,completed_by,handover_notes) values(v.id,v.animal_id,auth.uid(),p_reason);
    update public.animals set status='adopted' where id=v.animal_id;
    perform private.record_event('animal',v.animal_id,'on_hold','adopted','Handover completed');
    select * into v_listing from public.pet_listings where animal_id=v.animal_id for update;
    update public.pet_listings set status='archived',version=version+1 where id=v_listing.id;
    perform private.record_event('listing',v_listing.id,v_listing.status,'archived','Adoption completed');
    for v_other in select * from public.adoption_applications where animal_id=v.animal_id and id<>p_id and status in ('submitted','under_review','interview') for update loop
      update public.adoption_applications set status='rejected',updated_at=now() where id=v_other.id;
      perform private.record_event('application',v_other.id,v_other.status,'rejected','Pet placed with another adopter');
      perform private.notify(v_other.adopter_id,'Application update','The pet has been placed with another adopter. Our team can help you explore other pets.');
    end loop;
  end if;
  update public.adoption_applications set status=v_next, updated_at=now(),
    checklist=case when p_action='approve' then p_checklist else checklist end,
    interview_at=case when p_action='schedule_interview' then p_interview_at else interview_at end,
    interview_details=case when p_action='schedule_interview' then p_interview_details else interview_details end where id=p_id;
  perform private.record_event('application',p_id,v.status,v_next,p_reason);
  perform private.notify(v.adopter_id,'Application update','Your application is now '||replace(v_next,'_',' ')||'. Open the app for details.');
end; $$;
create function public.start_application_review(p_id uuid, p_reason text) returns void language sql security definer set search_path='' as $$ select private.application_action(p_id,'start_review',p_reason); $$;
create function public.schedule_application_interview(p_id uuid, p_reason text, p_interview_at timestamptz, p_interview_details text) returns void language sql security definer set search_path='' as $$ select private.application_action(p_id,'schedule_interview',p_reason,'{}',p_interview_at,p_interview_details); $$;
create function public.approve_application(p_id uuid, p_reason text, p_checklist jsonb) returns void language sql security definer set search_path='' as $$ select private.application_action(p_id,'approve',p_reason,p_checklist); $$;
create function public.reject_application(p_id uuid, p_reason text) returns void language sql security definer set search_path='' as $$ select private.application_action(p_id,'reject',p_reason); $$;
create function public.withdraw_application(p_id uuid, p_reason text) returns void language sql security definer set search_path='' as $$ select private.application_action(p_id,'withdraw',p_reason); $$;
create function public.complete_placement(p_id uuid, p_reason text) returns void language sql security definer set search_path='' as $$ select private.application_action(p_id,'complete_placement',p_reason); $$;
create function public.fail_placement(p_id uuid, p_reason text) returns void language sql security definer set search_path='' as $$ select private.application_action(p_id,'fail_placement',p_reason); $$;

-- Only the Edge Function can call this RPC; the caller cannot spoof their reporter identity.
create function public.ingest_rescue_report(p_data jsonb, p_reporter_id uuid, p_rate_key text, p_payload_hash text) returns uuid
language plpgsql security definer set search_path='' as $$
declare v_id uuid; v_existing public.rescue_reports;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_data->>'idempotency_key',0));
  select * into v_existing from public.rescue_reports where idempotency_key=(p_data->>'idempotency_key')::uuid;
  if v_existing.id is not null then
    if v_existing.payload_hash<>p_payload_hash or v_existing.reporter_id is distinct from p_reporter_id then raise exception using errcode='PT409',message='Idempotency key already used.'; end if;
    return v_existing.id;
  end if;
  perform private.limit_action('rescue:'||p_rate_key,5,3600);
  insert into public.rescue_reports(reporter_id,reporter_name,reporter_contact,description,location_details,latitude,longitude,urgency,idempotency_key,payload_hash)
  values(p_reporter_id,p_data->>'reporter_name',p_data->>'reporter_contact',p_data->>'description',p_data->>'location_details',(p_data->>'latitude')::double precision,(p_data->>'longitude')::double precision,p_data->>'urgency',(p_data->>'idempotency_key')::uuid,p_payload_hash) returning id into v_id;
  perform private.record_event('rescue',v_id,null,'submitted','Private rescue report received');
  if p_reporter_id is not null then perform private.notify(p_reporter_id,'Report received','The shelter will review your private rescue report. This is not an emergency service.'); end if;
  return v_id;
end; $$;

create function private.rescue_action(p_id uuid, p_action text, p_reason text) returns void
language plpgsql security definer set search_path='' as $$
declare v public.rescue_reports; v_next text; v_assignment public.rescue_assignments;
begin
  perform private.require_role(array['staff','admin']);
  select * into v from public.rescue_reports where id=p_id for update;
  v_next:=case
    when p_action='triage' and v.status='submitted' then 'triaged'
    when p_action='start' and v.status='triaged' then 'in_progress'
    when p_action='resolve' and v.status in ('triaged','in_progress') then 'resolved'
    when p_action='close' and v.status in ('submitted','triaged','assigned','in_progress') then 'closed' end;
  if v_next is null then raise exception using errcode='PT409',message='This rescue action is no longer available.'; end if;
  if length(trim(coalesce(p_reason,''))) not between 5 and 2000 then raise exception using errcode='22023',message='Provide a reason between 5 and 2000 characters.'; end if;
  if v_next in ('resolved','closed') then
    for v_assignment in select * from public.rescue_assignments where report_id=p_id and status in ('offered','accepted') for update loop
      update public.rescue_assignments set status='cancelled' where id=v_assignment.id;
      perform private.record_event('assignment',v_assignment.id,v_assignment.status,'cancelled','Report closed by staff');
      perform private.notify(v_assignment.volunteer_id,'Assignment closed','Staff have closed your assigned report.');
    end loop;
  end if;
  update public.rescue_reports set status=v_next,triage_notes=p_reason,updated_at=now() where id=p_id;
  perform private.record_event('rescue',p_id,v.status,v_next,p_reason);
  if v.reporter_id is not null then perform private.notify(v.reporter_id,'Rescue report update','Your report is now '||replace(v_next,'_',' ')||'.'); end if;
end; $$;
create function public.triage_rescue_report(p_id uuid,p_reason text) returns void language sql security definer set search_path='' as $$ select private.rescue_action(p_id,'triage',p_reason); $$;
create function public.start_rescue_response(p_id uuid,p_reason text) returns void language sql security definer set search_path='' as $$ select private.rescue_action(p_id,'start',p_reason); $$;
create function public.resolve_rescue_report(p_id uuid,p_reason text) returns void language sql security definer set search_path='' as $$ select private.rescue_action(p_id,'resolve',p_reason); $$;
create function public.close_rescue_report(p_id uuid,p_reason text) returns void language sql security definer set search_path='' as $$ select private.rescue_action(p_id,'close',p_reason); $$;

create function public.assign_rescue_report(p_id uuid,p_volunteer_id uuid,p_safety_instructions text) returns uuid
language plpgsql security definer set search_path='' as $$
declare v public.rescue_reports; v_id uuid;
begin
  perform private.require_role(array['staff','admin']);
  select * into v from public.rescue_reports where id=p_id for update;
  if v.status is distinct from 'triaged' then raise exception using errcode='PT409',message='Triage the report before assignment.'; end if;
  if not exists(select 1 from public.memberships where user_id=p_volunteer_id and role='volunteer') then raise exception using errcode='22023',message='Choose an approved volunteer.'; end if;
  insert into public.rescue_assignments(report_id,volunteer_id,assigned_by,safety_instructions) values(p_id,p_volunteer_id,auth.uid(),p_safety_instructions) returning id into v_id;
  update public.rescue_reports set status='assigned',updated_at=now() where id=p_id;
  perform private.record_event('rescue',p_id,v.status,'assigned','Assigned to an approved volunteer');
  perform private.record_event('assignment',v_id,null,'offered','Assignment offered');
  perform private.notify(p_volunteer_id,'New rescue assignment','Review the safety instructions and accept or decline your assignment.');
  return v_id;
end; $$;
create function private.assignment_action(p_id uuid,p_action text,p_reason text) returns void
language plpgsql security definer set search_path='' as $$
declare v public.rescue_assignments; r public.rescue_reports; v_next text; v_rescue_next text;
begin
  perform private.require_role(array['volunteer']);
  select * into v from public.rescue_assignments where id=p_id and volunteer_id=auth.uid();
  if v.id is null then raise exception using errcode='42501',message='Assignment not accessible.'; end if;
  select * into r from public.rescue_reports where id=v.report_id for update;
  select * into v from public.rescue_assignments where id=p_id for update;
  v_next:=case when p_action='accept' and v.status='offered' then 'accepted' when p_action='decline' and v.status='offered' then 'declined' when p_action='complete' and v.status='accepted' then 'completed' end;
  if v_next is null then raise exception using errcode='PT409',message='Assignment action is no longer available.'; end if;
  if length(trim(coalesce(p_reason,'')))<5 then raise exception using errcode='22023',message='Provide a progress note.'; end if;
  v_rescue_next:=case v_next when 'accepted' then 'in_progress' when 'declined' then 'triaged' else 'resolved' end;
  update public.rescue_assignments set status=v_next where id=p_id;
  update public.rescue_reports set status=v_rescue_next,updated_at=now() where id=r.id;
  perform private.record_event('assignment',p_id,v.status,v_next,p_reason);
  perform private.record_event('rescue',r.id,r.status,v_rescue_next,'Volunteer assignment updated');
  if r.reporter_id is not null then perform private.notify(r.reporter_id,'Rescue report update','Your report is now '||replace(v_rescue_next,'_',' ')||'.'); end if;
end; $$;
create function public.accept_assignment(p_id uuid,p_reason text) returns void language sql security definer set search_path='' as $$ select private.assignment_action(p_id,'accept',p_reason); $$;
create function public.decline_assignment(p_id uuid,p_reason text) returns void language sql security definer set search_path='' as $$ select private.assignment_action(p_id,'decline',p_reason); $$;
create function public.complete_assignment(p_id uuid,p_reason text) returns void language sql security definer set search_path='' as $$ select private.assignment_action(p_id,'complete',p_reason); $$;
create function public.get_assignment_location(p_id uuid) returns table(location_details text,latitude double precision,longitude double precision,description text)
language sql stable security definer set search_path='' as $$
  select r.location_details,r.latitude,r.longitude,r.description from public.rescue_reports r join public.rescue_assignments a on a.report_id=r.id
  where a.id=p_id and a.volunteer_id=auth.uid() and a.status='accepted' and private.has_role(array['volunteer']);
$$;

create function public.request_volunteer_access(p_reason text) returns void
language plpgsql security definer set search_path='' as $$
declare v_id uuid;
begin
  perform private.require_verified();
  perform private.limit_action('role-request:'||auth.uid(),3,86400);
  if private.has_role(array['volunteer']) then raise exception using errcode='PT409',message='You are already an approved volunteer.'; end if;
  insert into public.role_requests(user_id,reason) values(auth.uid(),p_reason) returning id into v_id;
  insert into public.audit_events(actor_id,action,entity_type,entity_id) values(auth.uid(),'volunteer_requested','role_request',v_id);
end; $$;
create function public.decide_role_request(p_id uuid,p_approve boolean,p_reason text) returns void
language plpgsql security definer set search_path='' as $$
declare v public.role_requests;
begin
  perform private.require_role(array['admin']);
  select * into v from public.role_requests where id=p_id for update;
  if v.status is distinct from 'pending' then raise exception using errcode='PT409',message='Request already decided.'; end if;
  if length(trim(coalesce(p_reason,'')))<5 then raise exception using errcode='22023',message='Provide a decision reason.'; end if;
  if p_approve then insert into public.memberships(user_id,role,approved_by) values(v.user_id,v.role,auth.uid()) on conflict do nothing; end if;
  update public.role_requests set status=case when p_approve then 'approved' else 'rejected' end,decision_reason=p_reason where id=p_id;
  insert into public.audit_events(actor_id,action,entity_type,entity_id,metadata) values(auth.uid(),'role_request_decided','role_request',p_id,jsonb_build_object('approved',p_approve));
  perform private.notify(v.user_id,'Volunteer request reviewed',case when p_approve then 'Your volunteer access has been approved.' else 'Your volunteer request was not approved. Contact the shelter to discuss next steps.' end);
end; $$;
create function public.set_member_role(p_user_id uuid,p_role text,p_grant boolean,p_reason text) returns void
language plpgsql security definer set search_path='' as $$
begin
  perform private.require_role(array['admin']);
  perform pg_advisory_xact_lock(hashtextextended('membership-admin-change',0));
  if p_role not in ('volunteer','staff','admin') or length(trim(coalesce(p_reason,'')))<5 then raise exception using errcode='22023',message='Choose a privileged role and provide a reason.'; end if;
  if not p_grant and p_role='admin' and (select count(*) from public.memberships where role='admin')<=1 then raise exception using errcode='PT409',message='The shelter must retain an administrator.'; end if;
  if not p_grant and p_role='volunteer' and exists(select 1 from public.rescue_assignments where volunteer_id=p_user_id and status in ('offered','accepted')) then raise exception using errcode='PT409',message='Close active assignments before revoking volunteer access.'; end if;
  if p_grant then
    insert into public.memberships(user_id,role,approved_by) values(p_user_id,p_role,auth.uid()) on conflict do nothing;
  else delete from public.memberships where user_id=p_user_id and role=p_role; end if;
  insert into public.audit_events(actor_id,action,entity_type,entity_id,metadata) values(auth.uid(),'membership_changed','user',p_user_id,jsonb_build_object('role',p_role,'granted',p_grant));
  perform private.notify(p_user_id,'Access updated','Your shelter access was updated. Sign in to review your dashboard.');
end; $$;
create function public.mark_notification_read(p_id uuid) returns void language sql security definer set search_path='' as $$ update public.notifications set read_at=now() where id=p_id and user_id=auth.uid(); $$;

-- Explicit allowlist. Helpers remain private, never directly callable by clients.
do $$ declare f text; begin
  foreach f in array array['create_animal_and_listing','edit_listing','submit_listing_for_review','approve_listing','reject_listing','revise_listing','archive_listing','submit_application','start_application_review','schedule_application_interview','approve_application','reject_application','withdraw_application','complete_placement','fail_placement','triage_rescue_report','start_rescue_response','resolve_rescue_report','close_rescue_report','assign_rescue_report','accept_assignment','decline_assignment','complete_assignment','get_assignment_location','request_volunteer_access','decide_role_request','set_member_role','mark_notification_read'] loop
    execute format('grant execute on function public.%I to authenticated',f);
  end loop;
end; $$;
revoke execute on function public.ingest_rescue_report from public,anon,authenticated;
grant execute on function public.ingest_rescue_report to service_role;
