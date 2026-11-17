-- New photos live in Cloudinary. Existing Supabase Storage and data-URL photos
-- remain readable until the shelter chooses to migrate or remove them.
alter table public.rescue_reports add column photo_public_id text
  check (photo_public_id is null or photo_public_id ~ '^pawlink/reports/[0-9a-f-]{36}$');

create function public.attach_cloudinary_pet_media(
  p_actor uuid, p_listing_id uuid, p_public_id text, p_alt text
) returns uuid
language plpgsql security definer set search_path='' as $$
declare v public.pet_listings; v_position integer; v_id uuid;
begin
  if not exists(select 1 from public.memberships where user_id=p_actor and role in ('staff','admin')) then
    raise exception using errcode='42501',message='Staff access required.';
  end if;
  select * into v from public.pet_listings where id=p_listing_id for update;
  if v.status is distinct from 'draft' then
    raise exception using errcode='PT409',message='Photos can only be added to a draft listing.';
  end if;
  if p_public_id !~ ('^pawlink/pets/'||p_listing_id::text||'/[0-9a-f-]{36}$')
    or length(trim(p_alt)) not between 1 and 160 then
    raise exception using errcode='22023',message='Invalid photo reference or description.';
  end if;
  select coalesce(max(position)+1,0) into v_position from public.pet_media where listing_id=p_listing_id;
  if v_position>=6 then raise exception using errcode='22023',message='A listing can have at most six photos.'; end if;
  insert into public.pet_media(listing_id,path,alt_text,position)
    values(p_listing_id,p_public_id,trim(p_alt),v_position) returning id into v_id;
  update public.pet_listings set version=version+1 where id=p_listing_id;
  insert into public.audit_events(actor_id,action,entity_type,entity_id)
    values(p_actor,'photo_uploaded','listing',p_listing_id);
  return v_id;
end; $$;

revoke all on function public.attach_cloudinary_pet_media(uuid,uuid,text,text) from public,anon,authenticated;

grant execute on function public.attach_cloudinary_pet_media(uuid,uuid,text,text) to service_role;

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
  insert into public.rescue_reports(reporter_id,reporter_name,reporter_contact,description,location_details,latitude,longitude,urgency,idempotency_key,payload_hash,photo_public_id)
  values(p_reporter_id,p_data->>'reporter_name',p_data->>'reporter_contact',p_data->>'description',p_data->>'location_details',(p_data->>'latitude')::double precision,(p_data->>'longitude')::double precision,p_data->>'urgency',(p_data->>'idempotency_key')::uuid,p_payload_hash,p_data->>'photo_public_id') returning id into v_id;
  perform private.record_event('rescue',v_id,null,'submitted','Private rescue report received');
  if p_reporter_id is not null then perform private.notify(p_reporter_id,'Report received','The shelter will review your private rescue report. This is not an emergency service.'); end if;
  return v_id;
end; $$;

create table private.cloudinary_deletions (
  public_id text primary key,
  delivery_type text not null check (delivery_type in ('authenticated','upload')),
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  lease_until timestamptz,
  lease_token uuid,
  attempts integer not null default 0,
  last_error text
);

create function public.claim_cloudinary_deletions(p_limit integer default 20)
returns table(public_id text,delivery_type text,lease_token uuid)
language plpgsql security definer set search_path='' as $$
begin
  return query with claimed as (
    select d.public_id from private.cloudinary_deletions d
    where d.deleted_at is null and (d.lease_until is null or d.lease_until<now()) and d.attempts<8
    order by d.created_at limit greatest(1,least(p_limit,50)) for update skip locked
  ), leased as (
    update private.cloudinary_deletions d
    set lease_until=now()+interval '5 minutes',lease_token=gen_random_uuid(),attempts=attempts+1
    from claimed c where d.public_id=c.public_id returning d.*
  ) select l.public_id,l.delivery_type,l.lease_token from leased l;
end; $$;

create function public.finish_cloudinary_deletion(
  p_public_id text,p_lease_token uuid,p_success boolean,p_error text default null
) returns void
language plpgsql security definer set search_path='' as $$
begin
  update private.cloudinary_deletions set
    deleted_at=case when p_success then now() else null end,
    last_error=case when p_success then null else left(p_error,200) end,
    lease_until=null,lease_token=null
  where public_id=p_public_id and lease_token=p_lease_token and deleted_at is null;
end; $$;

revoke all on function public.claim_cloudinary_deletions(integer) from public,anon,authenticated;

grant execute on function public.claim_cloudinary_deletions(integer) to service_role;

revoke all on function public.finish_cloudinary_deletion(text,uuid,boolean,text) from public,anon,authenticated;

grant execute on function public.finish_cloudinary_deletion(text,uuid,boolean,text) to service_role;

create or replace function public.run_retention() returns void
language plpgsql security definer set search_path='' as $$
begin
  insert into private.cloudinary_deletions(public_id,delivery_type)
    select photo_public_id,'authenticated' from public.rescue_reports
    where status in ('resolved','closed') and updated_at<now()-interval '180 days' and photo_public_id is not null
    on conflict(public_id) do nothing;
  update public.rescue_reports set reporter_name='Removed',reporter_contact='Removed',location_details='Removed',latitude=null,longitude=null,description='Removed under the shelter retention policy.',triage_notes=null,photo_data_url=null,photo_public_id=null
    where status in ('resolved','closed') and updated_at<now()-interval '180 days' and reporter_contact<>'Removed';
  update public.adoption_applications set answers='{}',interview_details=null
    where status in ('rejected','withdrawn','placement_failed') and updated_at<now()-interval '365 days' and answers<>'{}'::jsonb;
  delete from private.rate_limits where window_start<now()-interval '7 days';
  insert into public.audit_events(action,entity_type,entity_id) values('retention_completed','organization','00000000-0000-0000-0000-000000000001');
end; $$;
