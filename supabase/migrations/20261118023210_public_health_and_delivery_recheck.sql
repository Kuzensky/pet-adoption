-- Public health summary for listings, and a delivery-time recipient check for email.
--
-- The public summary is a short set of adopter-facing facts that staff choose
-- to publish. It lives on the listing, so every change goes back through
-- administrator review with the rest of the listing. Private medical notes stay
-- in public.medical_summaries and are never returned by public reads.

alter table public.pet_listings
  add column vaccination_status text not null default 'unknown'
    check (vaccination_status in ('up_to_date','in_progress','not_started','unknown')),
  add column spay_neuter_status text not null default 'unknown'
    check (spay_neuter_status in ('done','scheduled','not_yet','not_applicable','unknown')),
  add column microchipped text not null default 'unknown'
    check (microchipped in ('yes','no','unknown')),
  add column health_summary text not null default ''
    check (length(health_summary) <= 600),
  add column health_checked_on date;

-- Staff read listings through column grants; keep the new public fields readable.
grant select (vaccination_status, spay_neuter_status, microchipped, health_summary, health_checked_on)
  on public.pet_listings to authenticated;

-- Applies the public health keys present in p_data; absent keys keep their value.
create function private.apply_public_health(p_listing uuid, p_data jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare v_checked date;
begin
  if p_data ? 'vaccination_status' and p_data->>'vaccination_status' not in ('up_to_date','in_progress','not_started','unknown') then
    raise exception using errcode = '22023', message = 'Choose a vaccination status from the list.';
  end if;
  if p_data ? 'spay_neuter_status' and p_data->>'spay_neuter_status' not in ('done','scheduled','not_yet','not_applicable','unknown') then
    raise exception using errcode = '22023', message = 'Choose a spay or neuter status from the list.';
  end if;
  if p_data ? 'microchipped' and p_data->>'microchipped' not in ('yes','no','unknown') then
    raise exception using errcode = '22023', message = 'Choose whether the pet is microchipped.';
  end if;
  if length(coalesce(p_data->>'health_summary', '')) > 600 then
    raise exception using errcode = '22023', message = 'Keep the public health summary under 600 characters.';
  end if;
  if nullif(p_data->>'health_checked_on', '') is not null then
    begin
      v_checked := (p_data->>'health_checked_on')::date;
    exception when others then
      raise exception using errcode = '22023', message = 'Use a valid date for the last health check (YYYY-MM-DD).';
    end;
    if v_checked > current_date then
      raise exception using errcode = '22023', message = 'The last health check cannot be in the future.';
    end if;
  end if;
  update public.pet_listings set
    vaccination_status = coalesce(p_data->>'vaccination_status', vaccination_status),
    spay_neuter_status = coalesce(p_data->>'spay_neuter_status', spay_neuter_status),
    microchipped = coalesce(p_data->>'microchipped', microchipped),
    health_summary = case when p_data ? 'health_summary' then trim(coalesce(p_data->>'health_summary', '')) else health_summary end,
    health_checked_on = case when p_data ? 'health_checked_on' then v_checked else health_checked_on end
  where id = p_listing;
end; $$;
revoke all on function private.apply_public_health(uuid, jsonb) from public, anon, authenticated;

-- Intake and new listings record the public health facts in the same transaction.
create or replace function public.create_animal_and_listing(p_data jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_shelter uuid := private.actor_shelter((p_data->>'organization_id')::uuid, array['staff','admin']);
  v_animal uuid; v_listing uuid;
begin
  insert into public.animals(organization_id, name, internal_notes, created_by)
    values(v_shelter, trim(p_data->>'name'), coalesce(p_data->>'internal_notes', ''), auth.uid()) returning id into v_animal;
  insert into public.pet_listings(animal_id, name, species, breed, age_group, age_label, size, sex, description, temperament, care_requirements)
    values(v_animal, trim(p_data->>'name'), p_data->>'species', p_data->>'breed', p_data->>'age_group', p_data->>'age_label',
      p_data->>'size', p_data->>'sex', p_data->>'description', array(select jsonb_array_elements_text(coalesce(p_data->'temperament', '[]'))),
      p_data->>'care_requirements') returning id into v_listing;
  perform private.apply_public_health(v_listing, p_data);
  if coalesce(p_data->>'medical_notes', '') <> '' then
    insert into public.medical_summaries(animal_id, notes, updated_by) values(v_animal, p_data->>'medical_notes', auth.uid());
  end if;
  perform private.record_event('animal', v_animal, null, 'in_care', 'Animal intake');
  perform private.record_event('listing', v_listing, null, 'draft', 'Listing created');
  return v_listing;
end; $$;

-- Editing returns the listing to draft (unchanged behaviour), now including health facts.
create or replace function public.edit_listing(p_id uuid, p_version integer, p_data jsonb, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_entity_role('listing', p_id, array['staff','admin']);
  perform private.edit_listing_v1(p_id, p_version, p_data, p_reason);
  perform private.apply_public_health(p_id, p_data);
end; $$;

-- Public catalogue: adds the health facts. Private notes are still excluded.
drop function public.get_public_pets(text, text, text, text, text, text, integer, integer, uuid, uuid);
create function public.get_public_pets(
  p_search text default '', p_species text default null, p_age text default null, p_size text default null,
  p_sex text default null, p_availability text default null, p_page integer default 0, p_limit integer default 12,
  p_id uuid default null, p_shelter uuid default null
)
returns table(id uuid, animal_id uuid, name text, species text, breed text, age_group text, age_label text, size text,
  sex text, description text, temperament text[], care_requirements text, availability text, media jsonb,
  total_count bigint, shelter_id uuid, shelter_name text,
  vaccination_status text, spay_neuter_status text, microchipped text, health_summary text, health_checked_on date)
language sql stable security definer set search_path = ''
as $$
  select l.id, l.animal_id, l.name, l.species, l.breed, l.age_group, l.age_label, l.size, l.sex, l.description,
    l.temperament, l.care_requirements, a.status,
    coalesce((select jsonb_agg(jsonb_build_object('path', m.path, 'alt_text', m.alt_text) order by m.position)
      from public.pet_media m where m.listing_id = l.id), '[]'),
    count(*) over(), o.id, o.name,
    l.vaccination_status, l.spay_neuter_status, l.microchipped, l.health_summary, l.health_checked_on
  from public.pet_listings l
  join public.animals a on a.id = l.animal_id
  join public.organizations o on o.id = a.organization_id
  where l.status = 'published' and a.status <> 'adopted'
    and (p_id is null or l.id = p_id)
    and (p_shelter is null or a.organization_id = p_shelter)
    and (p_species is null or l.species = p_species) and (p_age is null or l.age_group = p_age)
    and (p_size is null or l.size = p_size) and (p_sex is null or l.sex = p_sex)
    and (p_availability is null or a.status = p_availability)
    and (coalesce(p_search, '') = '' or l.name ilike '%' || left(p_search, 100) || '%'
      or l.breed ilike '%' || left(p_search, 100) || '%')
  order by l.created_at desc, l.id
  limit greatest(1, least(p_limit, 48)) offset greatest(0, least(p_page, 10000)) * greatest(1, least(p_limit, 48));
$$;
revoke execute on function public.get_public_pets(text, text, text, text, text, text, integer, integer, uuid, uuid) from public;
grant execute on function public.get_public_pets(text, text, text, text, text, text, integer, integer, uuid, uuid) to anon, authenticated;

-- Email: re-check the recipient when a job is claimed, not only when it was queued.
-- Jobs whose recipient is no longer a verified, non-guest address are closed
-- without sending; the in-app notification is unaffected.
create or replace function public.claim_notification_jobs(p_limit integer default 20)
returns table(id uuid, lease_token uuid, recipient text, title text, body text)
language plpgsql security definer set search_path = '' as $$
begin
  update private.notification_outbox o
    set failed_at = now(), last_error = 'Recipient email is no longer verified.', lease_until = null, lease_token = null
  from public.notifications n join auth.users u on u.id = n.user_id
  where n.id = o.notification_id and o.delivered_at is null and o.failed_at is null
    and (u.email_confirmed_at is null or coalesce(u.email, '') = '' or coalesce(u.is_anonymous, false));
  return query with claimed as (
    select o.id from private.notification_outbox o
    where o.delivered_at is null and o.failed_at is null and o.available_at <= now()
      and (o.lease_until is null or o.lease_until < now()) and o.attempts < 8
    order by o.created_at limit greatest(1, least(p_limit, 50)) for update skip locked
  ), leased as (
    update private.notification_outbox o set lease_until = now() + interval '5 minutes', lease_token = gen_random_uuid(), attempts = attempts + 1
    from claimed c where o.id = c.id returning o.*
  ) select l.id, l.lease_token, u.email::text, n.title, n.body from leased l
    join public.notifications n on n.id = l.notification_id
    join auth.users u on u.id = n.user_id and u.email_confirmed_at is not null and coalesce(u.email, '') <> '';
end; $$;
