-- Personal onboarding belongs to an identity, including anonymous Auth users.
create table public.adopter_profiles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  age integer check (age between 1 and 120),
  city text not null default '' check (length(city) <= 100),
  contact text not null default '' check (length(contact) <= 200),
  species text[] not null default '{}' check (species <@ array['dog','cat','other']::text[]),
  pet_ages text[] not null default '{}' check (pet_ages <@ array['baby','young','adult','senior']::text[]),
  pet_sizes text[] not null default '{}' check (pet_sizes <@ array['small','medium','large']::text[]),
  home jsonb not null default '{}' check (jsonb_typeof(home) = 'object' and octet_length(home::text) <= 8000),
  onboarding_step integer not null default 0 check (onboarding_step between 0 and 4),
  consent_version text,
  completed_at timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.adopter_profiles enable row level security;
revoke all on public.adopter_profiles from public, anon, authenticated;
grant select on public.adopter_profiles to authenticated;
create policy own_adopter_profile on public.adopter_profiles for select to authenticated
  using (user_id = (select auth.uid()));

create function public.get_my_adopter_profile() returns jsonb
language sql stable security definer set search_path = '' as $$
  select to_jsonb(a) || jsonb_build_object('full_name', p.full_name)
  from public.adopter_profiles a join public.profiles p on p.id = a.user_id
  where a.user_id = (select auth.uid());
$$;

create function public.save_my_adopter_profile(p_data jsonb, p_complete boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_name text := regexp_replace(trim(p_data->>'full_name'), '\s+', ' ', 'g');
  v_age integer; v_city text := trim(coalesce(p_data->>'city',''));
begin
  if auth.uid() is null then raise exception using errcode='42501', message='Start a guest session or sign in first.'; end if;
  if jsonb_typeof(p_data) is distinct from 'object' then
    raise exception using errcode='22023', message='Provide a valid profile.';
  end if;
  v_age := nullif(p_data->>'age','')::integer;
  if length(coalesce(v_name,'')) > 100 then raise exception using errcode='22023', message='Name must be at most 100 characters.'; end if;
  if (p_complete or exists(select 1 from public.adopter_profiles where user_id=auth.uid() and completed_at is not null))
    and (coalesce(v_name,'') = '' or v_age is null or v_city = '') then
    raise exception using errcode='22023', message='Complete your name, age, city and privacy consent.';
  end if;
  if p_complete and coalesce(p_data->>'consent_version','') <> '2026-11-v1' then
    raise exception using errcode='22023', message='Review and accept the privacy consent.';
  end if;
  if coalesce(v_name,'') <> '' then perform public.update_my_name(v_name); end if;
  insert into public.adopter_profiles as a
    (user_id,age,city,contact,species,pet_ages,pet_sizes,home,onboarding_step,consent_version,completed_at)
  values (auth.uid(),v_age,v_city,trim(coalesce(p_data->>'contact','')),
    array(select jsonb_array_elements_text(coalesce(p_data->'species','[]'))),
    array(select jsonb_array_elements_text(coalesce(p_data->'pet_ages','[]'))),
    array(select jsonb_array_elements_text(coalesce(p_data->'pet_sizes','[]'))),
    coalesce(p_data->'home','{}'),coalesce((p_data->>'onboarding_step')::integer,0),
    case when p_complete then '2026-11-v1' end,case when p_complete then now() end)
  on conflict(user_id) do update set age=excluded.age,city=excluded.city,contact=excluded.contact,
    species=excluded.species,pet_ages=excluded.pet_ages,pet_sizes=excluded.pet_sizes,home=excluded.home,
    onboarding_step=excluded.onboarding_step,consent_version=coalesce(excluded.consent_version,a.consent_version),
    completed_at=coalesce(a.completed_at,excluded.completed_at),updated_at=now();
  return public.get_my_adopter_profile();
end; $$;
revoke all on function public.get_my_adopter_profile() from public, anon;
revoke all on function public.save_my_adopter_profile(jsonb, boolean) from public, anon;
grant execute on function public.get_my_adopter_profile() to authenticated;
grant execute on function public.save_my_adopter_profile(jsonb, boolean) to authenticated;
