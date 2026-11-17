create table public.rescue_media (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.rescue_reports(id) on delete cascade,
  uploader_id uuid not null references auth.users(id),
  path text not null unique,
  alt_text text not null check(length(trim(alt_text)) between 1 and 160),
  client_key uuid not null,
  content_hash text not null,
  created_at timestamptz not null default now(),
  unique(report_id,client_key)
);
create index rescue_media_uploader on public.rescue_media(uploader_id);
alter table public.rescue_media enable row level security;
revoke all on public.rescue_media from public,anon,authenticated;
alter table public.rescue_reports add column intake_listing_id uuid references public.pet_listings(id);
create index rescue_intake_listing on public.rescue_reports(intake_listing_id) where intake_listing_id is not null;

create function private.can_read_rescue_media(p_report uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select auth.uid() is not null and exists(select 1 from public.rescue_reports r where r.id=p_report and
    (r.reporter_id=auth.uid() or private.has_shelter_role(r.organization_id,array['staff','admin']) or
      (private.has_shelter_role(r.organization_id,array['volunteer']) and exists(select 1 from public.rescue_assignments a
        where a.report_id=r.id and a.volunteer_id=auth.uid() and a.status='accepted'))));
$$;
create function private.can_read_rescue_file(p_path text) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.rescue_media where path=p_path and private.can_read_rescue_media(report_id));
$$;
revoke all on function private.can_read_rescue_file(text) from public,anon;
grant execute on function private.can_read_rescue_file(text) to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
  values('rescue-evidence','rescue-evidence',false,5242880,array['image/jpeg']);
create policy authorized_rescue_evidence on storage.objects for select to authenticated
  using(bucket_id='rescue-evidence' and private.can_read_rescue_file(name));

create function public.authorize_rescue_upload(p_actor uuid,p_report uuid,p_key uuid,p_hash text,p_alt text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r public.rescue_reports;m public.rescue_media;
begin
  perform private.require_open_identity(p_actor);
  select * into r from public.rescue_reports where id=p_report;
  if p_actor is null or r.id is null or not (coalesce(r.reporter_id=p_actor,false) or exists(select 1 from public.memberships
    where user_id=p_actor and organization_id=r.organization_id and role in ('staff','admin'))) then
    raise exception using errcode='42501',message='Only the reporter or this shelter team can add evidence.';end if;
  if p_key is null or p_hash is null or p_hash !~ '^[a-f0-9]{64}$' or length(trim(coalesce(p_alt,''))) not between 1 and 160 then
    raise exception using errcode='22023',message='Add a photo description and a valid upload key.';end if;
  select * into m from public.rescue_media where report_id=p_report and client_key=p_key;
  if m.id is not null then
    if m.uploader_id<>p_actor or m.content_hash<>p_hash or m.alt_text<>trim(p_alt) then
      raise exception using errcode='PT409',message='This upload key was used for a different photo.';end if;
    return jsonb_build_object('id',m.id,'path',m.path,'alt_text',m.alt_text,'created_at',m.created_at);
  end if;
  if r.status in ('resolved','closed') then raise exception using errcode='PT409',message='Photos can be added while the report is open.';end if;
  return null;
end; $$;
revoke all on function public.authorize_rescue_upload(uuid,uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.authorize_rescue_upload(uuid,uuid,uuid,text,text) to service_role;
create function public.register_rescue_media(p_actor uuid,p_report uuid,p_key uuid,p_hash text,p_alt text,p_path text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_existing jsonb;m public.rescue_media;
begin
  perform 1 from public.rescue_reports where id=p_report for update;
  v_existing:=public.authorize_rescue_upload(p_actor,p_report,p_key,p_hash,p_alt);
  if v_existing is not null then return v_existing;end if;
  if p_path is null or p_path !~ ('^'||p_report::text||'/[a-f0-9-]{36}\.jpg$') or not exists(
    select 1 from storage.objects where bucket_id='rescue-evidence' and name=p_path) then
    raise exception using errcode='22023',message='A protected, uploaded photo is required.';end if;
  if (select count(*) from public.rescue_media where report_id=p_report)>=6 then
    raise exception using errcode='22023',message='A report can have up to six photos.';end if;
  insert into public.rescue_media(report_id,uploader_id,path,alt_text,client_key,content_hash)
    values(p_report,p_actor,p_path,trim(p_alt),p_key,p_hash) returning * into m;
  return jsonb_build_object('id',m.id,'path',m.path,'alt_text',m.alt_text,'created_at',m.created_at);
end; $$;
revoke all on function public.register_rescue_media(uuid,uuid,uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.register_rescue_media(uuid,uuid,uuid,text,text,text) to service_role;

create function private.rescue_media_dto(p_report uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'path',path,'alt_text',alt_text,'created_at',created_at) order by created_at),'[]')
  from public.rescue_media where report_id=p_report and private.can_read_rescue_media(p_report);
$$;
create function public.get_rescue_journey(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare r public.rescue_reports;v_staff boolean;
begin
  select * into r from public.rescue_reports where id=p_id;
  v_staff:=private.has_shelter_role(r.organization_id,array['staff','admin']);
  if r.id is null or auth.uid() is null or not (coalesce(r.reporter_id=auth.uid(),false) or v_staff) then
    raise exception using errcode='42501',message='This private rescue report is not accessible.';end if;
  return jsonb_build_object('report',jsonb_build_object('id',r.id,'organization_id',r.organization_id,'reporter_id',r.reporter_id,
    'reporter_name',r.reporter_name,'reporter_contact',r.reporter_contact,'description',r.description,'location_details',r.location_details,
    'latitude',r.latitude,'longitude',r.longitude,'urgency',r.urgency,'status',r.status,'created_at',r.created_at),
    'shelter',(select jsonb_build_object('id',id,'name',name) from public.organizations where id=r.organization_id),
    'can_manage',v_staff,'intake_listing_id',case when v_staff then r.intake_listing_id else null end,
    'photos',private.rescue_media_dto(r.id),
    'history',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'new_state',new_state,'reason',reason,'created_at',created_at) order by created_at,id),'[]')
      from public.status_history where entity_type='rescue' and entity_id=r.id));
end; $$;
revoke all on function public.get_rescue_journey(uuid) from public,anon;
grant execute on function public.get_rescue_journey(uuid) to authenticated;

create function public.get_assignment_journey(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare a public.rescue_assignments;r public.rescue_reports;v_staff boolean;v_accepted boolean;
begin
  select * into a from public.rescue_assignments where id=p_id;
  select * into r from public.rescue_reports where id=a.report_id;
  v_staff:=private.has_shelter_role(r.organization_id,array['staff','admin']);
  if a.id is null or auth.uid() is null or not(v_staff or
    (a.volunteer_id=auth.uid() and private.has_shelter_role(r.organization_id,array['volunteer']))) then
    raise exception using errcode='42501',message='Assignment not accessible.';end if;
  v_accepted:=v_staff or a.status='accepted';
  return jsonb_build_object('assignment',jsonb_build_object('id',a.id,'report_id',r.id,'volunteer_id',a.volunteer_id,
    'safety_instructions',a.safety_instructions,'status',a.status,'created_at',a.created_at),
    'shelter',(select jsonb_build_object('id',id,'name',name) from public.organizations where id=r.organization_id),
    'can_manage',v_staff,'report_status',r.status,'description',case when v_accepted then r.description else null end,
    'location_details',case when v_accepted then r.location_details else null end,
    'latitude',case when v_accepted then r.latitude else null end,'longitude',case when v_accepted then r.longitude else null end,
    'photos',case when v_accepted then private.rescue_media_dto(r.id) else '[]'::jsonb end,
    'history',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'new_state',new_state,'reason',reason,'created_at',created_at) order by created_at,id),'[]')
      from public.status_history where entity_type='assignment' and entity_id=a.id));
end; $$;
revoke all on function public.get_assignment_journey(uuid) from public,anon;
grant execute on function public.get_assignment_journey(uuid) to authenticated;

create function public.intake_rescued_animal(p_report uuid,p_data jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare r public.rescue_reports;v_listing uuid;
begin
  perform private.require_entity_role('rescue',p_report,array['staff','admin']);
  select * into r from public.rescue_reports where id=p_report for update;
  if r.intake_listing_id is not null then return r.intake_listing_id;end if;
  if r.status<>'resolved' then raise exception using errcode='PT409',message='Resolve the rescue before recording animal intake.';end if;
  if p_data ? 'organization_id' and (p_data->>'organization_id')::uuid is distinct from r.organization_id then
    raise exception using errcode='42501',message='Intake must belong to the receiving shelter.';end if;
  v_listing:=public.create_animal_and_listing(p_data||jsonb_build_object('organization_id',r.organization_id));
  update public.rescue_reports set intake_listing_id=v_listing,updated_at=now() where id=p_report;
  perform private.record_event('rescue',p_report,r.status,r.status,'Animal received into internal shelter care. A listing will be reviewed separately.');
  if r.reporter_id is not null then
    perform private.notify(r.reporter_id,'Rescued animal received','The shelter has recorded an internal intake for your resolved report.');
  end if;
  return v_listing;
end; $$;
revoke all on function public.intake_rescued_animal(uuid,jsonb) from public,anon;
grant execute on function public.intake_rescued_animal(uuid,jsonb) to authenticated;
