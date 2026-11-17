-- The hosted 20261117091659 history entry contains zero statements. Fresh
-- installs already create these records from that source file; existing hosted
-- installs receive the same implementation here without changing old history.
do $repair$
begin
  if to_regclass('public.saved_pets') is null and to_regclass('public.application_drafts') is null then
    execute $restore$
create table public.saved_pets (
  user_id uuid not null references public.profiles(id) on delete cascade,
  listing_id uuid not null references public.pet_listings(id),
  public_snapshot jsonb not null,
  created_at timestamptz not null default now(),
  primary key(user_id,listing_id)
);
create table public.application_drafts (
  user_id uuid not null references public.profiles(id) on delete cascade,
  listing_id uuid not null references public.pet_listings(id),
  organization_id uuid not null references public.organizations(id),
  pet_name text not null,
  answers jsonb not null default '{}'
    check(jsonb_typeof(answers)='object' and octet_length(answers::text)<=12000),
  idempotency_key uuid not null default gen_random_uuid(),
  updated_at timestamptz not null default now(),
  primary key(user_id,listing_id)
);
create index application_drafts_shelter on public.application_drafts(organization_id);
alter table public.saved_pets enable row level security;
alter table public.application_drafts enable row level security;
revoke all on public.saved_pets,public.application_drafts from public,anon,authenticated;
grant select on public.saved_pets,public.application_drafts to authenticated;
create policy own_saved_pets on public.saved_pets for select to authenticated using(user_id=(select auth.uid()));
create policy own_application_drafts on public.application_drafts for select to authenticated using(user_id=(select auth.uid()));

create function public.set_saved_pet(p_listing uuid,p_saved boolean) returns void
language plpgsql security definer set search_path='' as $$
declare v_pet jsonb;
begin
  if auth.uid() is null then raise exception using errcode='42501',message='Start a guest session or sign in.'; end if;
  if not p_saved then delete from public.saved_pets where user_id=auth.uid() and listing_id=p_listing; return; end if;
  perform private.require_adopter_profile();
  select to_jsonb(p) into v_pet from public.get_public_pets(p_id=>p_listing) p;
  if v_pet is null then raise exception using errcode='PT409',message='This pet is no longer listed.'; end if;
  insert into public.saved_pets(user_id,listing_id,public_snapshot) values(auth.uid(),p_listing,v_pet)
    on conflict(user_id,listing_id) do nothing;
end; $$;
create function public.get_saved_pets() returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('listing_id',s.listing_id,'saved_at',s.created_at,
    'is_available',l.status='published' and a.status='in_care',
    'is_listed',l.status='published' and a.status<>'adopted',
    'pet',coalesce((select to_jsonb(p) from public.get_public_pets(p_id=>s.listing_id) p),
      s.public_snapshot||jsonb_build_object('availability',a.status))) order by s.created_at desc),'[]')
  from public.saved_pets s join public.pet_listings l on l.id=s.listing_id join public.animals a on a.id=l.animal_id
  where s.user_id=(select auth.uid());
$$;
create function public.get_application_drafts() returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(to_jsonb(d)||jsonb_build_object('shelter_name',o.name,
    'is_available',l.status='published' and a.status='in_care') order by d.updated_at desc),'[]')
  from public.application_drafts d join public.organizations o on o.id=d.organization_id
  join public.pet_listings l on l.id=d.listing_id join public.animals a on a.id=l.animal_id
  where d.user_id=(select auth.uid());
$$;
create function public.save_application_draft(p_listing uuid,p_answers jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_pet public.pet_listings; v_animal public.animals; v_draft public.application_drafts;
begin
  perform private.require_adopter_profile();
  if jsonb_typeof(p_answers) is distinct from 'object' or octet_length(p_answers::text)>12000
    or exists(select 1 from jsonb_each(p_answers) e where e.key not in ('home','experience','care_plan','contact','consent'))
    or exists(select 1 from jsonb_each(p_answers) e where e.key<>'consent' and jsonb_typeof(e.value)<>'string')
    or (p_answers ? 'consent' and jsonb_typeof(p_answers->'consent')<>'boolean') then
    raise exception using errcode='22023',message='Provide valid application answers.';
  end if;
  select * into v_pet from public.pet_listings where id=p_listing;
  select * into v_animal from public.animals where id=v_pet.animal_id;
  if v_pet.status is distinct from 'published' or v_animal.status is distinct from 'in_care' then
    raise exception using errcode='PT409',message='This pet is not accepting applications.';
  end if;
  if exists(select 1 from public.adoption_applications where adopter_id=auth.uid() and listing_id=p_listing
    and status in ('submitted','under_review','interview','approved','placement_completed')) then
    raise exception using errcode='PT409',message='You already have an application for this pet.';
  end if;
  insert into public.application_drafts as d(user_id,listing_id,organization_id,pet_name,answers)
    values(auth.uid(),p_listing,v_animal.organization_id,v_pet.name,p_answers)
    on conflict(user_id,listing_id) do update set answers=excluded.answers,updated_at=now()
    returning * into v_draft;
  return to_jsonb(v_draft);
end; $$;
create function public.delete_application_draft(p_listing uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
  delete from public.application_drafts where user_id=(select auth.uid()) and listing_id=p_listing;
end; $$;

-- Submission retains the existing profile snapshot, duplicate prevention, and
-- reservation locks. Only a successful submit clears the caller's saved draft.
alter function public.submit_application(uuid,jsonb,uuid) set schema private;
alter function private.submit_application(uuid,jsonb,uuid) rename to submit_application_with_profile;
revoke all on function private.submit_application_with_profile(uuid,jsonb,uuid) from public,anon,authenticated,service_role;
create function public.submit_application(p_listing_id uuid,p_answers jsonb,p_idempotency_key uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare v_id uuid;
begin
  v_id:=private.submit_application_with_profile(p_listing_id,p_answers,p_idempotency_key);
  delete from public.application_drafts where user_id=auth.uid() and listing_id=p_listing_id;
  return v_id;
end; $$;
revoke all on function public.set_saved_pet(uuid,boolean),public.get_saved_pets(),public.get_application_drafts(),
  public.save_application_draft(uuid,jsonb),public.delete_application_draft(uuid),public.submit_application(uuid,jsonb,uuid) from public,anon;
grant execute on function public.set_saved_pet(uuid,boolean),public.get_saved_pets(),public.get_application_drafts(),
  public.save_application_draft(uuid,jsonb),public.delete_application_draft(uuid),public.submit_application(uuid,jsonb,uuid) to authenticated;
$restore$;
  elsif to_regclass('public.saved_pets') is null or to_regclass('public.application_drafts') is null then
    raise exception 'Saved adoption records are partially installed; inspect before repair.';
  end if;
end;
$repair$;
