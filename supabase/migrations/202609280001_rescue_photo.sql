-- A bounded, sanitized photo shares the report's RLS and retention lifecycle.
alter table public.rescue_reports add column photo_data_url text
  check (photo_data_url is null or (length(photo_data_url) <= 1400000 and photo_data_url like 'data:image/jpeg;base64,%'));

create or replace function public.ingest_rescue_report(p_data jsonb, p_reporter_id uuid, p_rate_key text, p_payload_hash text) returns uuid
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
  insert into public.rescue_reports(reporter_id,reporter_name,reporter_contact,description,location_details,latitude,longitude,urgency,idempotency_key,payload_hash,photo_data_url)
  values(p_reporter_id,p_data->>'reporter_name',p_data->>'reporter_contact',p_data->>'description',p_data->>'location_details',(p_data->>'latitude')::double precision,(p_data->>'longitude')::double precision,p_data->>'urgency',(p_data->>'idempotency_key')::uuid,p_payload_hash,p_data->>'photo_data_url') returning id into v_id;
  perform private.record_event('rescue',v_id,null,'submitted','Private rescue report received');
  if p_reporter_id is not null then perform private.notify(p_reporter_id,'Report received','The shelter will review your private rescue report. This is not an emergency service.'); end if;
  return v_id;
end; $$;

create or replace function public.run_retention() returns void
language plpgsql security definer set search_path='' as $$
begin
  update public.rescue_reports set reporter_name='Removed',reporter_contact='Removed',location_details='Removed',latitude=null,longitude=null,description='Removed under the shelter retention policy.',triage_notes=null,photo_data_url=null
    where status in ('resolved','closed') and updated_at<now()-interval '180 days' and reporter_contact<>'Removed';
  update public.adoption_applications set answers='{}',interview_details=null
    where status in ('rejected','withdrawn','placement_failed') and updated_at<now()-interval '365 days' and answers<>'{}'::jsonb;
  delete from private.rate_limits where window_start<now()-interval '7 days';
  insert into public.audit_events(action,entity_type,entity_id) values('retention_completed','organization','00000000-0000-0000-0000-000000000001');
end; $$;
