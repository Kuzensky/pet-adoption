-- Shelter-specific staff invitations. Public signup only ever creates an
-- adopter; staff and administrator access come from an invitation created by
-- an administrator of that shelter (or the existing authorized role grant).
-- Codes are shown once to the inviting administrator and stored only as a
-- SHA-256 hash. Each code is single use, expires, and may be tied to an email.

create table public.shelter_invitations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  role text not null check (role in ('staff', 'admin')),
  email text check (email is null or (length(email) between 3 and 254 and email = lower(email) and position('@' in email) > 1)),
  note text check (note is null or length(note) <= 200),
  code_hash text not null unique,
  created_by uuid not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_by uuid,
  accepted_at timestamptz,
  revoked_at timestamptz,
  check ((accepted_at is null) = (accepted_by is null))
);
create index shelter_invitations_org on public.shelter_invitations (organization_id, created_at desc);
alter table public.shelter_invitations enable row level security;
-- No direct table access: everything goes through the checked commands below.
revoke all on public.shelter_invitations from anon, authenticated;

create function private.invitation_hash(p_code text) returns text
language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')), 'UTF8')), 'hex');
$$;

-- Administrators of the shelter create an invitation and receive its code once.
create function public.create_shelter_invitation(p_shelter uuid, p_role text, p_email text default null, p_note text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_shelter uuid := private.actor_shelter(p_shelter, array['admin']);
  v_raw text := upper(replace(gen_random_uuid()::text, '-', ''));
  v_code text := substr(v_raw, 1, 4) || '-' || substr(v_raw, 5, 4) || '-' || substr(v_raw, 9, 4);
  v_email text := nullif(lower(trim(coalesce(p_email, ''))), '');
  v_row public.shelter_invitations;
begin
  if p_role not in ('staff', 'admin') then
    raise exception using errcode = '22023', message = 'Invite someone as staff or administrator.';
  end if;
  perform private.limit_action('invite:' || auth.uid()::text, 30, 3600);
  insert into public.shelter_invitations (organization_id, role, email, note, code_hash, created_by)
    values (v_shelter, p_role, v_email, nullif(trim(coalesce(p_note, '')), ''), private.invitation_hash(v_code), auth.uid())
    returning * into v_row;
  insert into public.audit_events (actor_id, action, entity_type, entity_id, metadata)
    values (auth.uid(), 'invitation_created', 'organization', v_shelter,
      jsonb_build_object('invitation_id', v_row.id, 'role', p_role, 'email_bound', v_email is not null));
  return jsonb_build_object('id', v_row.id, 'code', v_code, 'role', v_row.role, 'email', v_row.email,
    'expires_at', v_row.expires_at);
end; $$;

-- Administrators see their shelter's invitations (never the codes).
create function public.get_shelter_invitations(p_shelter uuid)
returns table (id uuid, role text, email text, note text, created_at timestamptz, expires_at timestamptz,
  accepted_at timestamptz, accepted_name text, revoked_at timestamptz, status text)
language plpgsql stable security definer set search_path = '' as $$
declare v_shelter uuid := private.actor_shelter(p_shelter, array['admin']);
begin
  return query
    select i.id, i.role, i.email, i.note, i.created_at, i.expires_at, i.accepted_at, p.full_name, i.revoked_at,
      case when i.accepted_at is not null then 'accepted' when i.revoked_at is not null then 'revoked'
        when i.expires_at <= now() then 'expired' else 'pending' end
    from public.shelter_invitations i
    left join public.profiles p on p.id = i.accepted_by
    where i.organization_id = v_shelter
    order by i.created_at desc
    limit 100;
end; $$;

create function public.revoke_shelter_invitation(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.shelter_invitations;
begin
  select * into v from public.shelter_invitations where id = p_id for update;
  if v.id is null or not private.has_shelter_role(v.organization_id, array['admin']) then
    raise exception using errcode = '42501', message = 'You do not have permission for this invitation.';
  end if;
  if v.accepted_at is not null then
    raise exception using errcode = 'PT409', message = 'This invitation was already accepted. Change the member''s role instead.';
  end if;
  update public.shelter_invitations set revoked_at = coalesce(revoked_at, now()) where id = p_id;
  insert into public.audit_events (actor_id, action, entity_type, entity_id, metadata)
    values (auth.uid(), 'invitation_revoked', 'organization', v.organization_id, jsonb_build_object('invitation_id', p_id));
end; $$;

-- A signed-in, permanent (non-guest) account redeems a code. It grants exactly
-- the invited role at that shelter. Repeating an accepted code is harmless.
create function public.accept_shelter_invitation(p_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v public.shelter_invitations;
  v_email text;
begin
  if v_user is null then raise exception using errcode = '42501', message = 'Sign in to accept an invitation.'; end if;
  select lower(email) into v_email from auth.users where id = v_user and is_anonymous is not true;
  if not found then
    raise exception using errcode = '42501', message = 'Save your account with an email before joining a shelter team.';
  end if;
  perform private.limit_action('invite-accept:' || v_user::text, 10, 3600);
  select * into v from public.shelter_invitations where code_hash = private.invitation_hash(p_code) for update;
  if v.id is null or v.revoked_at is not null or (v.accepted_at is null and v.expires_at <= now())
    or (v.accepted_by is not null and v.accepted_by <> v_user) then
    raise exception using errcode = 'PT404', message = 'This invitation code is not valid. Ask the shelter for a new one.';
  end if;
  if v.email is not null and v.email is distinct from v_email then
    raise exception using errcode = '42501', message = 'This invitation was sent to a different email address.';
  end if;
  if v.accepted_at is null then
    insert into public.memberships (user_id, organization_id, role, approved_by)
      values (v_user, v.organization_id, v.role, v.created_by) on conflict do nothing;
    update public.shelter_invitations set accepted_by = v_user, accepted_at = now() where id = v.id;
    insert into public.audit_events (actor_id, action, entity_type, entity_id, metadata)
      values (v_user, 'invitation_accepted', 'organization', v.organization_id,
        jsonb_build_object('invitation_id', v.id, 'role', v.role));
    perform set_config('pawlink.event_shelter', v.organization_id::text, true);
    perform private.notify(v.created_by, 'Invitation accepted',
      coalesce((select full_name from public.profiles where id = v_user), 'A new member') || ' joined as ' || v.role || '.');
  end if;
  return jsonb_build_object('organization_id', v.organization_id, 'role', v.role,
    'organization_name', (select name from public.organizations where id = v.organization_id));
end; $$;

-- Administrators manage their own shelter's team: everyone holding a role there.
create function public.get_shelter_members(p_shelter uuid)
returns table (user_id uuid, full_name text, roles text[])
language plpgsql stable security definer set search_path = '' as $$
declare v_shelter uuid := private.actor_shelter(p_shelter, array['admin']);
begin
  return query
    select m.user_id, coalesce(p.full_name, 'Member'), array_agg(m.role order by m.role)
    from public.memberships m left join public.profiles p on p.id = m.user_id
    where m.organization_id = v_shelter and m.role in ('volunteer', 'staff', 'admin')
    group by m.user_id, p.full_name
    order by coalesce(p.full_name, 'Member');
end; $$;

revoke all on function private.invitation_hash(text) from public, anon, authenticated;
revoke all on function public.create_shelter_invitation(uuid, text, text, text) from public, anon;
revoke all on function public.get_shelter_invitations(uuid) from public, anon;
revoke all on function public.revoke_shelter_invitation(uuid) from public, anon;
revoke all on function public.accept_shelter_invitation(text) from public, anon;
revoke all on function public.get_shelter_members(uuid) from public, anon;
grant execute on function public.create_shelter_invitation(uuid, text, text, text) to authenticated;
grant execute on function public.get_shelter_invitations(uuid) to authenticated;
grant execute on function public.revoke_shelter_invitation(uuid) to authenticated;
grant execute on function public.accept_shelter_invitation(text) to authenticated;
grant execute on function public.get_shelter_members(uuid) to authenticated;
