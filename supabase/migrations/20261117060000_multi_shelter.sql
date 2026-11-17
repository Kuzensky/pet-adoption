-- Many shelters: drop the one-row rule, describe each shelter, and let anyone
-- browse shelters and the animals each one currently has in care.

alter table public.organizations drop column singleton;
alter table public.organizations
  add column city text check (city is null or length(city) between 1 and 80),
  add column address text check (address is null or length(address) between 1 and 200),
  add column phone text check (phone is null or length(phone) between 1 and 40),
  add column email text check (email is null or length(email) between 3 and 120),
  add column description text check (description is null or length(description) between 1 and 600),
  add column photo_url text check (photo_url is null or (photo_url like 'https://%' and length(photo_url) <= 500));

-- Animals are now listed per shelter.
create index if not exists animals_organization_id_idx on public.animals (organization_id);

-- Public pet search gains a shelter filter and returns which shelter has each pet.
drop function public.get_public_pets(text, text, text, text, text, text, integer, integer, uuid);
create function public.get_public_pets(
  p_search text default '', p_species text default null, p_age text default null, p_size text default null,
  p_sex text default null, p_availability text default null, p_page integer default 0, p_limit integer default 12,
  p_id uuid default null, p_shelter uuid default null
)
returns table(id uuid, animal_id uuid, name text, species text, breed text, age_group text, age_label text, size text,
  sex text, description text, temperament text[], care_requirements text, availability text, media jsonb,
  total_count bigint, shelter_id uuid, shelter_name text)
language sql stable security definer set search_path = ''
as $$
  select l.id, l.animal_id, l.name, l.species, l.breed, l.age_group, l.age_label, l.size, l.sex, l.description,
    l.temperament, l.care_requirements, a.status,
    coalesce((select jsonb_agg(jsonb_build_object('path', m.path, 'alt_text', m.alt_text) order by m.position)
      from public.pet_media m where m.listing_id = l.id), '[]'),
    count(*) over(), o.id, o.name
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

-- Shelters with how many published animals each has in care or on hold. Security
-- definer because listings are staff-only under RLS; it exposes counts only.
create function public.get_shelters(p_id uuid default null)
returns table(id uuid, name text, city text, address text, phone text, email text, description text,
  photo_url text, in_care bigint, on_hold bigint)
language sql stable security definer set search_path = ''
as $$
  select o.id, o.name, o.city, o.address, o.phone, o.email, o.description, o.photo_url,
    count(l.id) filter (where a.status = 'in_care'),
    count(l.id) filter (where a.status = 'on_hold')
  from public.organizations o
  left join public.animals a on a.organization_id = o.id and a.status <> 'adopted'
  left join public.pet_listings l on l.animal_id = a.id and l.status = 'published'
  where p_id is null or o.id = p_id
  group by o.id
  order by o.name;
$$;
revoke execute on function public.get_shelters(uuid) from public;
grant execute on function public.get_shelters(uuid) to anon, authenticated;
