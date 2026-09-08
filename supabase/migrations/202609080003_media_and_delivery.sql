insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('pet-media','pet-media',false,5242880,array['image/jpeg','image/png']);
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('private-files','private-files',false,5242880,array['application/pdf','image/jpeg','image/png']);

create function private.can_read_pet_media(p_path text) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.pet_media m join public.pet_listings l on l.id=m.listing_id
    where m.path=p_path and (l.status='published' or private.has_role(array['staff','admin'])));
$$;
grant execute on function private.can_read_pet_media to anon,authenticated;
create policy approved_pet_photos on storage.objects for select to anon,authenticated
using(bucket_id='pet-media' and private.can_read_pet_media(name));
-- No client upload policy: originals must pass the sanitizing Edge Function.
create policy medical_files_staff_read on storage.objects for select to authenticated
using(bucket_id='private-files' and private.has_role(array['staff','admin']));

create function public.authorize_media_upload(p_actor uuid,p_listing_id uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
  if not exists(select 1 from public.memberships where user_id=p_actor and role in ('staff','admin')) then raise exception using errcode='42501',message='Staff access required.'; end if;
  if not exists(select 1 from public.pet_listings where id=p_listing_id and status='draft') then raise exception using errcode='PT409',message='Photos can only be added to a draft listing.'; end if;
  perform private.limit_action('media:'||p_actor,30,3600);
end; $$;
create function public.attach_pet_media(p_actor uuid,p_listing_id uuid,p_path text,p_alt text) returns uuid
language plpgsql security definer set search_path='' as $$
declare v public.pet_listings; v_position integer; v_id uuid;
begin
  if not exists(select 1 from public.memberships where user_id=p_actor and role in ('staff','admin')) then raise exception using errcode='42501',message='Staff access required.'; end if;
  select * into v from public.pet_listings where id=p_listing_id for update;
  if v.status is distinct from 'draft' then raise exception using errcode='PT409',message='Listing is no longer a draft.'; end if;
  if p_path not like p_listing_id::text||'/%' or not exists(select 1 from storage.objects where bucket_id='pet-media' and name=p_path) then raise exception using errcode='22023',message='Invalid media path.'; end if;
  select coalesce(max(position)+1,0) into v_position from public.pet_media where listing_id=p_listing_id;
  if v_position>=6 then raise exception using errcode='22023',message='A listing can have at most six photos.'; end if;
  insert into public.pet_media(listing_id,path,alt_text,position) values(p_listing_id,p_path,p_alt,v_position) returning id into v_id;
  update public.pet_listings set version=version+1 where id=p_listing_id;
  insert into public.audit_events(actor_id,action,entity_type,entity_id) values(p_actor,'photo_uploaded','listing',p_listing_id);
  return v_id;
end; $$;

create function public.claim_notification_jobs(p_limit integer default 20)
returns table(id uuid,lease_token uuid,recipient text,title text,body text)
language plpgsql security definer set search_path='' as $$
begin
  return query with claimed as (
    select o.id from private.notification_outbox o
    where o.delivered_at is null and o.failed_at is null and o.available_at<=now()
      and (o.lease_until is null or o.lease_until<now()) and o.attempts<8
    order by o.created_at limit greatest(1,least(p_limit,50)) for update skip locked
  ), leased as (
    update private.notification_outbox o set lease_until=now()+interval '5 minutes',lease_token=gen_random_uuid(),attempts=attempts+1
    from claimed c where o.id=c.id returning o.*
  ) select l.id,l.lease_token,u.email::text,n.title,n.body from leased l
    join public.notifications n on n.id=l.notification_id join auth.users u on u.id=n.user_id;
end; $$;
create function public.finish_notification_job(p_id uuid,p_lease_token uuid,p_success boolean,p_error text default null) returns void
language plpgsql security definer set search_path='' as $$
begin
  update private.notification_outbox set
    delivered_at=case when p_success then now() else null end,
    failed_at=case when not p_success and attempts>=8 then now() else null end,
    available_at=now()+make_interval(secs=>least(3600,power(2,attempts)::integer*30)),
    last_error=case when p_success then null else left(p_error,200) end,lease_until=null,lease_token=null
  where id=p_id and lease_token=p_lease_token and delivered_at is null;
end; $$;
create function public.get_delivery_health() returns table(pending bigint,failed bigint,delivered bigint)
language plpgsql stable security definer set search_path='' as $$
begin
  perform private.require_role(array['admin']);
  return query select count(*) filter(where delivered_at is null and failed_at is null),count(*) filter(where failed_at is not null),count(*) filter(where delivered_at is not null) from private.notification_outbox;
end; $$;
grant execute on function public.get_delivery_health to authenticated;

-- Scheduled retention of personal information; audit records deliberately contain no copies of it.
create function public.run_retention() returns void
language plpgsql security definer set search_path='' as $$
begin
  update public.rescue_reports set reporter_name='Removed',reporter_contact='Removed',location_details='Removed',latitude=null,longitude=null,description='Removed under the shelter retention policy.',triage_notes=null
    where status in ('resolved','closed') and updated_at<now()-interval '180 days' and reporter_contact<>'Removed';
  update public.adoption_applications set answers='{}',interview_details=null
    where status in ('rejected','withdrawn','placement_failed') and updated_at<now()-interval '365 days' and answers<>'{}'::jsonb;
  delete from private.rate_limits where window_start<now()-interval '7 days';
  insert into public.audit_events(action,entity_type,entity_id) values('retention_completed','organization','00000000-0000-0000-0000-000000000001');
end; $$;
do $$ declare f text; begin
  foreach f in array array['authorize_media_upload','attach_pet_media','claim_notification_jobs','finish_notification_job','run_retention'] loop
    execute format('revoke execute on function public.%I from public,anon,authenticated',f);
    execute format('grant execute on function public.%I to service_role',f);
  end loop;
end; $$;

-- Index policy predicates and common foreign-key lookups.
create index memberships_role on public.memberships(role,user_id);
create index profiles_created on public.profiles(created_at);
create index rescue_reporter on public.rescue_reports(reporter_id,created_at);
create index rescue_queue on public.rescue_reports(status,created_at);
create index volunteer_assignments on public.rescue_assignments(volunteer_id,status);
create index notifications_user on public.notifications(user_id,created_at desc);
create index role_requests_user on public.role_requests(user_id);
create index outbox_available on private.notification_outbox(available_at) where delivered_at is null and failed_at is null;
