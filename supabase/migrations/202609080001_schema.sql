-- One organization; private records never double as public listing DTOs.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, anon, service_role;
alter default privileges in schema public revoke execute on functions from public;
alter default privileges in schema private revoke execute on functions from public;

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  singleton boolean not null default true unique check (singleton),
  name text not null,
  created_at timestamptz not null default now()
);
insert into public.organizations (id, name) values ('00000000-0000-0000-0000-000000000001', 'Kindred Animal Shelter');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (length(full_name) between 1 and 100),
  created_at timestamptz not null default now()
);
create table public.memberships (
  user_id uuid not null references public.profiles(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) default '00000000-0000-0000-0000-000000000001',
  role text not null check (role in ('adopter', 'volunteer', 'staff', 'admin')),
  approved_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  primary key (user_id, organization_id, role)
);
create table public.role_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id),
  role text not null default 'volunteer' check (role = 'volunteer'),
  reason text not null check (length(reason) between 20 and 2000),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  decision_reason text,
  created_at timestamptz not null default now()
);
create unique index one_pending_role_request on public.role_requests(user_id, role) where status = 'pending';

create table public.animals (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) default '00000000-0000-0000-0000-000000000001',
  name text not null check (length(name) between 1 and 80),
  status text not null default 'in_care' check (status in ('in_care', 'on_hold', 'adopted')),
  internal_notes text not null default '' check (length(internal_notes) <= 10000),
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
create table public.medical_summaries (
  animal_id uuid primary key references public.animals(id),
  notes text not null check (length(notes) <= 10000),
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);
create table public.pet_listings (
  id uuid primary key default gen_random_uuid(),
  animal_id uuid not null unique references public.animals(id),
  name text not null check (length(name) between 1 and 80),
  species text not null check (species in ('dog', 'cat', 'other')),
  breed text not null check (length(breed) between 1 and 100),
  age_group text not null check (age_group in ('baby', 'young', 'adult', 'senior')),
  age_label text not null check (length(age_label) between 1 and 50),
  size text not null check (size in ('small', 'medium', 'large')),
  sex text not null check (sex in ('female', 'male', 'unknown')),
  description text not null check (length(description) between 20 and 5000),
  temperament text[] not null default '{}' check (cardinality(temperament) <= 8),
  care_requirements text not null check (length(care_requirements) between 10 and 3000),
  status text not null default 'draft' check (status in ('draft', 'pending_review', 'published', 'rejected', 'archived')),
  rejection_reason text,
  version integer not null default 1,
  published_at timestamptz,
  created_at timestamptz not null default now()
);
create index catalog_filter on public.pet_listings(status, species, age_group, size, sex);
create table public.pet_media (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.pet_listings(id) on delete cascade,
  path text not null unique,
  alt_text text not null check (length(alt_text) between 1 and 160),
  position integer not null check (position between 0 and 5),
  created_at timestamptz not null default now(),
  unique (listing_id, position)
);
create table public.adoption_applications (
  id uuid primary key default gen_random_uuid(),
  animal_id uuid not null references public.animals(id),
  listing_id uuid not null references public.pet_listings(id),
  adopter_id uuid not null references public.profiles(id),
  status text not null default 'submitted' check (status in ('submitted', 'under_review', 'interview', 'approved', 'placement_completed', 'rejected', 'withdrawn', 'placement_failed')),
  answers jsonb not null check (jsonb_typeof(answers) = 'object'),
  checklist jsonb not null default '{}',
  interview_at timestamptz,
  interview_details text,
  idempotency_key uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(adopter_id, idempotency_key)
);
create unique index one_active_application_per_adopter_animal
  on public.adoption_applications(adopter_id, animal_id)
  where status in ('submitted', 'under_review', 'interview', 'approved');
create unique index one_reservation_per_animal on public.adoption_applications(animal_id) where status = 'approved';
create index application_queue on public.adoption_applications(status, created_at);
create table public.placements (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null unique references public.adoption_applications(id),
  animal_id uuid not null unique references public.animals(id),
  completed_by uuid not null references auth.users(id),
  handover_notes text not null,
  completed_at timestamptz not null default now()
);
create table public.rescue_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references public.profiles(id),
  reporter_name text not null check (length(reporter_name) between 1 and 100),
  reporter_contact text not null check (length(reporter_contact) between 5 and 200),
  description text not null check (length(description) between 20 and 5000),
  location_details text not null check (length(location_details) between 5 and 1000),
  latitude double precision check (latitude between -90 and 90),
  longitude double precision check (longitude between -180 and 180),
  urgency text not null check (urgency in ('low', 'normal', 'urgent')),
  status text not null default 'submitted' check (status in ('submitted', 'triaged', 'assigned', 'in_progress', 'resolved', 'closed')),
  triage_notes text,
  idempotency_key uuid not null unique,
  payload_hash text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.rescue_assignments (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.rescue_reports(id),
  volunteer_id uuid not null references public.profiles(id),
  assigned_by uuid not null references auth.users(id),
  safety_instructions text not null check (length(safety_instructions) between 10 and 3000),
  status text not null default 'offered' check (status in ('offered', 'accepted', 'declined', 'completed', 'cancelled')),
  created_at timestamptz not null default now()
);
create unique index one_active_assignment on public.rescue_assignments(report_id) where status in ('offered', 'accepted');
create table public.status_history (
  id bigint generated always as identity primary key,
  entity_type text not null check (entity_type in ('animal', 'listing', 'application', 'rescue', 'assignment')),
  entity_id uuid not null,
  actor_id uuid references auth.users(id),
  previous_state text,
  new_state text not null,
  reason text not null,
  created_at timestamptz not null default now()
);
create index history_entity on public.status_history(entity_type, entity_id, created_at);
create table public.audit_events (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id),
  action text not null,
  entity_type text not null,
  entity_id uuid not null,
  -- No adopter answers, contacts, medical records or coordinates in audit payloads.
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id),
  title text not null,
  body text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create table private.notification_outbox (
  id uuid primary key default gen_random_uuid(),
  notification_id uuid not null unique references public.notifications(id),
  attempts integer not null default 0,
  available_at timestamptz not null default now(),
  lease_until timestamptz,
  lease_token uuid,
  delivered_at timestamptz,
  failed_at timestamptz,
  last_error text,
  created_at timestamptz not null default now()
);
create table private.rate_limits (
  key text primary key,
  window_start timestamptz not null default now(),
  hits integer not null default 1
);

create function private.has_role(p_roles text[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.memberships where user_id = (select auth.uid()) and role = any(p_roles));
$$;
grant execute on function private.has_role(text[]) to authenticated;
create function private.require_role(p_roles text[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.has_role(p_roles) then
    raise exception using errcode = '42501', message = 'You do not have permission for this action.';
  end if;
end; $$;
create function private.require_verified() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists(select 1 from auth.users where id = auth.uid() and email_confirmed_at is not null) then
    raise exception using errcode = '42501', message = 'Verify your email before continuing.';
  end if;
end; $$;
create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles(id, full_name) values(new.id, left(coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'), ''), 'Adopter'), 100));
  insert into public.memberships(user_id, role) values(new.id, 'adopter');
  return new;
end; $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function private.handle_new_user();

-- Immutable history and audit are written inside the same transaction as the action.
create function private.record_event(p_type text, p_id uuid, p_previous text, p_next text, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.status_history(entity_type, entity_id, actor_id, previous_state, new_state, reason)
    values(p_type, p_id, auth.uid(), p_previous, p_next, p_reason);
  insert into public.audit_events(actor_id, action, entity_type, entity_id, metadata)
    values(auth.uid(), p_next, p_type, p_id, jsonb_build_object('previous', p_previous, 'next', p_next));
end; $$;
create function private.notify(p_user uuid, p_title text, p_body text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  insert into public.notifications(user_id, title, body) values(p_user, p_title, p_body) returning id into v_id;
  insert into private.notification_outbox(notification_id) values(v_id);
end; $$;
create function private.limit_action(p_key text, p_limit integer, p_seconds integer) returns void
language plpgsql security definer set search_path = '' as $$
declare v_hits integer;
begin
  insert into private.rate_limits as r(key) values(p_key)
  on conflict(key) do update set
    hits = case when r.window_start < now() - make_interval(secs => p_seconds) then 1 else r.hits + 1 end,
    window_start = case when r.window_start < now() - make_interval(secs => p_seconds) then now() else r.window_start end
  returning hits into v_hits;
  if v_hits > p_limit then raise exception using errcode = 'PT429', message = 'Too many requests. Please try again later.'; end if;
end; $$;

-- Deny all direct writes. Reads are granted per table; RPCs own state transitions.
do $$ declare t text; begin
  foreach t in array array['organizations','profiles','memberships','role_requests','animals','medical_summaries','pet_listings','pet_media','adoption_applications','placements','rescue_reports','rescue_assignments','status_history','audit_events','notifications'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end; $$;
create policy organization_read on public.organizations for select to authenticated using(true);
create policy profiles_read on public.profiles for select to authenticated using(id = (select auth.uid()) or private.has_role(array['staff','admin']));
create policy memberships_read on public.memberships for select to authenticated using(user_id = (select auth.uid()) or private.has_role(array['staff','admin']));
create policy requests_read on public.role_requests for select to authenticated using(user_id = (select auth.uid()) or private.has_role(array['admin']));
create policy animals_read on public.animals for select to authenticated using(private.has_role(array['staff','admin']));
create policy medical_read on public.medical_summaries for select to authenticated using(private.has_role(array['staff','admin']));
create policy listings_read on public.pet_listings for select to authenticated using(private.has_role(array['staff','admin']));
create policy media_read on public.pet_media for select to authenticated using(private.has_role(array['staff','admin']));
create policy applications_read on public.adoption_applications for select to authenticated using(adopter_id = (select auth.uid()) or private.has_role(array['staff','admin']));
create policy placements_read on public.placements for select to authenticated using(private.has_role(array['staff','admin']) or exists(select 1 from public.adoption_applications a where a.id = application_id and a.adopter_id = (select auth.uid())));
create policy rescue_read on public.rescue_reports for select to authenticated using(reporter_id = (select auth.uid()) or private.has_role(array['staff','admin']));
create policy assignments_read on public.rescue_assignments for select to authenticated using(volunteer_id = (select auth.uid()) or private.has_role(array['staff','admin']));
create policy history_read on public.status_history for select to authenticated using(
  private.has_role(array['staff','admin']) or
  (entity_type = 'application' and exists(select 1 from public.adoption_applications a where a.id = entity_id and a.adopter_id = (select auth.uid()))) or
  (entity_type = 'rescue' and exists(select 1 from public.rescue_reports r where r.id = entity_id and r.reporter_id = (select auth.uid()))) or
  (entity_type = 'assignment' and exists(select 1 from public.rescue_assignments a where a.id = entity_id and a.volunteer_id = (select auth.uid())))
);
create policy audit_read on public.audit_events for select to authenticated using(private.has_role(array['admin']));
create policy notifications_read on public.notifications for select to authenticated using(user_id = (select auth.uid()));

create function public.get_public_pets(
  p_search text default '', p_species text default null, p_age text default null,
  p_size text default null, p_sex text default null, p_availability text default null,
  p_page integer default 0, p_limit integer default 12, p_id uuid default null
) returns table(id uuid, animal_id uuid, name text, species text, breed text, age_group text, age_label text, size text, sex text, description text, temperament text[], care_requirements text, availability text, media jsonb, total_count bigint)
language sql stable security definer set search_path = '' as $$
  select l.id, l.animal_id, l.name, l.species, l.breed, l.age_group, l.age_label, l.size, l.sex, l.description,
    l.temperament, l.care_requirements, a.status,
    coalesce((select jsonb_agg(jsonb_build_object('path', m.path, 'alt_text', m.alt_text) order by m.position) from public.pet_media m where m.listing_id = l.id), '[]'), count(*) over()
  from public.pet_listings l join public.animals a on a.id = l.animal_id
  where l.status = 'published' and a.status <> 'adopted'
    and (p_id is null or l.id = p_id)
    and (p_species is null or l.species = p_species) and (p_age is null or l.age_group = p_age)
    and (p_size is null or l.size = p_size) and (p_sex is null or l.sex = p_sex)
    and (p_availability is null or a.status = p_availability)
    and (coalesce(p_search, '') = '' or l.name ilike '%' || left(p_search,100) || '%' or l.breed ilike '%' || left(p_search,100) || '%')
  order by l.created_at desc, l.id
  limit greatest(1, least(p_limit, 48)) offset greatest(0, least(p_page,10000)) * greatest(1, least(p_limit,48));
$$;
grant execute on function public.get_public_pets to anon, authenticated;
