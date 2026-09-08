-- Supabase projects may grant EXECUTE to anon/authenticated through owner defaults.
-- Remove those defaults and apply an explicit RPC allowlist to this application.
alter default privileges in schema public revoke execute on functions from public,anon,authenticated;
alter default privileges in schema private revoke execute on functions from public,anon,authenticated;
revoke execute on all functions in schema public from public,anon,authenticated;

create function public.update_animal_care_record(p_id uuid,p_internal_notes text,p_medical_notes text,p_reason text) returns void
language plpgsql security definer set search_path='' as $$
begin
  perform private.require_role(array['staff','admin']);
  if length(trim(coalesce(p_reason,'')))<5 then raise exception using errcode='22023',message='Explain the private care record change.'; end if;
  perform 1 from public.animals where id=p_id for update;
  if not found then raise exception using errcode='PT404',message='Animal not found.'; end if;
  update public.animals set internal_notes=p_internal_notes where id=p_id;
  insert into public.medical_summaries(animal_id,notes,updated_by) values(p_id,p_medical_notes,auth.uid())
    on conflict(animal_id) do update set notes=excluded.notes,updated_by=auth.uid(),updated_at=now();
  insert into public.audit_events(actor_id,action,entity_type,entity_id) values(auth.uid(),'care_record_updated','animal',p_id);
end; $$;
create function public.record_assignment_progress(p_id uuid,p_reason text) returns void
language plpgsql security definer set search_path='' as $$
declare v public.rescue_assignments;
begin
  perform private.require_role(array['volunteer']);
  select * into v from public.rescue_assignments where id=p_id and volunteer_id=auth.uid() for update;
  if v.status is distinct from 'accepted' then raise exception using errcode='PT409',message='Accept an active assignment before recording progress.'; end if;
  if length(trim(coalesce(p_reason,''))) not between 5 and 2000 then raise exception using errcode='22023',message='Provide a progress note between 5 and 2000 characters.'; end if;
  perform private.record_event('assignment',p_id,'accepted','accepted',p_reason);
end; $$;

grant execute on function public.get_public_pets to anon,authenticated;
do $$ declare f text; begin
  foreach f in array array['create_animal_and_listing','edit_listing','submit_listing_for_review','approve_listing','reject_listing','revise_listing','archive_listing','submit_application','start_application_review','schedule_application_interview','approve_application','reject_application','withdraw_application','complete_placement','fail_placement','triage_rescue_report','start_rescue_response','resolve_rescue_report','close_rescue_report','assign_rescue_report','accept_assignment','decline_assignment','complete_assignment','get_assignment_location','request_volunteer_access','decide_role_request','set_member_role','mark_notification_read','get_applications','get_delivery_health','update_animal_care_record','record_assignment_progress'] loop
    execute format('grant execute on function public.%I to authenticated',f);
  end loop;
end; $$;

-- Do not grant service-worker RPCs to anonymous or signed-in app users.
do $$ declare f text; begin
  foreach f in array array['ingest_rescue_report','authorize_media_upload','attach_pet_media','claim_notification_jobs','finish_notification_job','run_retention'] loop
    execute format('grant execute on function public.%I to service_role',f);
  end loop;
end; $$;
