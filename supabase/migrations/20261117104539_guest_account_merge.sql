alter table public.profiles add column merged_into uuid references public.profiles(id);
create index profiles_merged_into on public.profiles(merged_into) where merged_into is not null;
create table private.account_merges (
  guest_id uuid primary key references public.profiles(id),
  target_id uuid not null references public.profiles(id),
  summary jsonb not null,
  archived_profile jsonb,
  archived_drafts jsonb not null default '[]',
  created_at timestamptz not null default now(),
  check(guest_id<>target_id)
);
create index account_merges_target on private.account_merges(target_id);
alter table public.role_requests drop constraint role_requests_status_check;
alter table public.role_requests add constraint role_requests_status_check check(status in ('pending','approved','rejected','withdrawn'));
alter table private.account_merges enable row level security;
revoke all on private.account_merges from public,anon,authenticated,service_role;
create table private.conversation_aliases (
  old_id uuid primary key,
  conversation_id uuid not null references public.conversations(id)
);
create index conversation_alias_destination on private.conversation_aliases(conversation_id);
alter table private.conversation_aliases enable row level security;
revoke all on private.conversation_aliases from public,anon,authenticated,service_role;

create function private.require_open_identity(p_user uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
  if p_user is null then return;end if;
  perform pg_advisory_xact_lock_shared(hashtextextended('identity:'||p_user::text,0));
  if exists(select 1 from public.profiles where id=p_user and merged_into is not null) then
    raise exception using errcode='42501',message='This guest profile has been saved to an account. Open Save my account and sign in to that account.';
  end if;
end; $$;
create function private.guard_merged_identity() returns trigger
language plpgsql security definer set search_path='' as $$
declare v_row jsonb;v_owner uuid;
begin
  if tg_op='DELETE' and auth.uid() is null then return old;end if;
  perform private.require_open_identity(auth.uid());
  v_row:=case when tg_op='DELETE' then to_jsonb(old) else to_jsonb(new) end;
  v_owner:=(v_row->>tg_argv[0])::uuid;
  perform private.require_open_identity(v_owner);
  if tg_op='DELETE' then return old;else return new;end if;
end; $$;
do $$ declare t text;field text;begin
  foreach t in array array['profiles','adopter_profiles','saved_pets','application_drafts','adoption_applications',
    'adoption_appointments','adoption_follow_ups','handover_acknowledgments','conversations','messages','conversation_reads',
    'conversation_reports','chat_attachments','rescue_reports','rescue_assignments','role_requests','memberships'] loop
    field:=case when t='profiles' then 'id'
      when t in ('adopter_profiles','saved_pets','application_drafts','conversation_reads','role_requests','memberships') then 'user_id'
      when t in ('adoption_applications','adoption_appointments','adoption_follow_ups','handover_acknowledgments') then 'adopter_id'
      when t='conversations' then 'customer_id' when t='messages' then 'sender_id'
      when t in ('conversation_reports','rescue_reports') then 'reporter_id'
      when t='chat_attachments' then 'customer_id' when t='rescue_assignments' then 'volunteer_id' end;
    execute format('create trigger reject_merged_identity before insert or update or delete on public.%I for each row execute function private.guard_merged_identity(%L)',t,field);
  end loop;
end $$;

-- Only the Edge Function may call this entry point. It validates both live
-- access tokens; no user IDs supplied by a mobile client are trusted as proof.
create function public.merge_guest_account_records(p_guest uuid,p_target uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_existing private.account_merges;v_source public.adoption_applications;v_target public.adoption_applications;
  v_thread public.conversations;v_destination public.conversations;v_profile jsonb;v_drafts jsonb;
  v_duplicates integer:=0;v_apps integer;v_messages integer;v_saved integer;v_summary jsonb;v_id uuid;
begin
  if p_guest is null or p_target is null or p_guest=p_target then raise exception using errcode='22023',message='Two different verified identities are required.';end if;
  perform pg_advisory_xact_lock(hashtextextended('identity:'||least(p_guest,p_target)::text,0));
  perform pg_advisory_xact_lock(hashtextextended('identity:'||greatest(p_guest,p_target)::text,0));
  select * into v_existing from private.account_merges where guest_id=p_guest;
  if v_existing.guest_id is not null then
    if v_existing.target_id<>p_target then raise exception using errcode='42501',message='This guest profile was already saved to a different account.';end if;
    return v_existing.summary;
  end if;
  perform 1 from auth.users where id in (p_guest,p_target) order by id for no key update;
  if not exists(select 1 from auth.users where id=p_guest and is_anonymous=true)
    or not exists(select 1 from auth.users where id=p_target and is_anonymous=false) then
    raise exception using errcode='42501',message='A guest identity and a permanent account are required.';end if;
  if exists(select 1 from public.profiles where id in(p_guest,p_target) and merged_into is not null)
    or exists(select 1 from public.memberships where user_id=p_guest and role in ('staff','admin')) then
    raise exception using errcode='42501',message='This guest identity cannot be merged automatically.';end if;
  select to_jsonb(a)||jsonb_build_object('full_name',p.full_name) into v_profile
    from public.adopter_profiles a join public.profiles p on p.id=a.user_id where a.user_id=p_guest;
  select coalesce(jsonb_agg(to_jsonb(d)),'[]') into v_drafts from public.application_drafts d where d.user_id=p_guest;
  select count(*) into v_apps from public.adoption_applications where adopter_id=p_guest;
  select count(*) into v_messages from public.messages where sender_id=p_guest;
  select count(*) into v_saved from public.saved_pets where user_id=p_guest;

  -- Retain all application IDs, submitted snapshots and completed placements.
  -- Animal-first ordering matches the review and reservation state machines.
  perform 1 from public.animals where id in(select animal_id from public.adoption_applications where adopter_id in(p_guest,p_target)) order by id for update;
  perform 1 from public.adoption_applications where adopter_id in(p_guest,p_target) order by id for update;
  for v_source in select * from public.adoption_applications where adopter_id=p_guest and status in ('submitted','under_review','interview','approved') order by id loop
    select * into v_target from public.adoption_applications where adopter_id=p_target and animal_id=v_source.animal_id
      and status in ('submitted','under_review','interview','approved','placement_completed') order by case status when 'placement_completed' then 0 when 'approved' then 1 else 2 end,id limit 1;
    if v_target.id is not null then
      v_id:=case when v_source.status='approved' and v_target.status<>'placement_completed' then v_target.id else v_source.id end;
      update public.adoption_applications set status='withdrawn',updated_at=now() where id=v_id;
      perform private.record_event('application',v_id,case when v_id=v_source.id then v_source.status else v_target.status end,'withdrawn','Duplicate application closed while combining two accounts owned by the same adopter.');
      v_duplicates:=v_duplicates+1;
    end if;
  end loop;
  update public.adoption_applications a set idempotency_key=gen_random_uuid() where adopter_id=p_guest
    and exists(select 1 from public.adoption_applications b where b.adopter_id=p_target and b.idempotency_key=a.idempotency_key);
  update public.adoption_applications set adopter_id=p_target where adopter_id=p_guest;
  update public.adoption_appointments set adopter_id=p_target where adopter_id=p_guest;
  update public.adoption_follow_ups set adopter_id=p_target where adopter_id=p_guest;
  update public.handover_acknowledgments set adopter_id=p_target where adopter_id=p_guest;

  insert into public.saved_pets(user_id,listing_id,public_snapshot,created_at)
    select p_target,listing_id,public_snapshot,created_at from public.saved_pets where user_id=p_guest
    on conflict(user_id,listing_id) do update set created_at=least(saved_pets.created_at,excluded.created_at);
  delete from public.saved_pets where user_id=p_guest;
  insert into public.application_drafts as d(user_id,listing_id,organization_id,pet_name,answers,idempotency_key,updated_at)
    select p_target,listing_id,organization_id,pet_name,answers,idempotency_key,updated_at from public.application_drafts where user_id=p_guest
    on conflict(user_id,listing_id) do nothing;
  delete from public.application_drafts where user_id=p_guest;
  select v_drafts||coalesce(jsonb_agg(to_jsonb(d)),'[]') into v_drafts from public.application_drafts d
    where d.user_id=p_target and exists(select 1 from public.adoption_applications a where a.adopter_id=p_target and a.listing_id=d.listing_id
      and a.status in ('submitted','under_review','interview','approved','placement_completed'));
  delete from public.application_drafts d where d.user_id=p_target and exists(select 1 from public.adoption_applications a
    where a.adopter_id=p_target and a.listing_id=d.listing_id and a.status in ('submitted','under_review','interview','approved','placement_completed'));
  -- Conflicting guest drafts remain available in the account's merge history.
  insert into public.adopter_profiles(user_id,age,city,contact,species,pet_ages,pet_sizes,home,onboarding_step,consent_version,completed_at,updated_at)
    select p_target,age,city,contact,species,pet_ages,pet_sizes,home,onboarding_step,consent_version,completed_at,now()
    from public.adopter_profiles where user_id=p_guest
    on conflict(user_id) do update set age=excluded.age,city=excluded.city,contact=excluded.contact,species=excluded.species,
      pet_ages=excluded.pet_ages,pet_sizes=excluded.pet_sizes,home=excluded.home,onboarding_step=excluded.onboarding_step,
      consent_version=excluded.consent_version,completed_at=excluded.completed_at,updated_at=now()
      where adopter_profiles.completed_at is null;

  -- Combine same-shelter threads. A restriction on either thread is retained.
  perform 1 from public.conversations where customer_id in(p_guest,p_target) order by id for update;
  for v_thread in select * from public.conversations where customer_id=p_guest order by id loop
    select * into v_destination from public.conversations where organization_id=v_thread.organization_id and customer_id=p_target;
    if v_destination.id is null then
      update public.conversations set customer_id=p_target where id=v_thread.id;
    else
      insert into public.conversation_reads(conversation_id,user_id,last_read_seq)
        select v_destination.id,case user_id when p_guest then p_target else user_id end,
          case when count(*)>=2 then min(last_read_seq) else 0 end
        from public.conversation_reads where conversation_id in(v_thread.id,v_destination.id)
        group by case user_id when p_guest then p_target else user_id end
        on conflict(conversation_id,user_id) do update set last_read_seq=excluded.last_read_seq;
      delete from public.conversation_reads where conversation_id=v_thread.id;
      update public.messages set conversation_id=v_destination.id where conversation_id=v_thread.id;
      update public.conversation_reports set conversation_id=v_destination.id where conversation_id=v_thread.id;
      update public.notifications set target_id=v_destination.id where target_type='conversation' and target_id=v_thread.id;
      update private.conversation_aliases set conversation_id=v_destination.id where conversation_id=v_thread.id;
      insert into private.conversation_aliases(old_id,conversation_id) values(v_thread.id,v_destination.id);
      update public.conversations set restricted=restricted or v_thread.restricted,
        restriction_reason=case when v_thread.restricted then concat_ws(' / ',nullif(restriction_reason,''),v_thread.restriction_reason) else restriction_reason end,
        assigned_staff_id=coalesce(assigned_staff_id,v_thread.assigned_staff_id),created_at=least(created_at,v_thread.created_at),updated_at=greatest(updated_at,v_thread.updated_at)
        where id=v_destination.id;
      delete from public.conversations where id=v_thread.id;
    end if;
  end loop;
  insert into public.conversation_reads(conversation_id,user_id,last_read_seq)
    select conversation_id,p_target,last_read_seq from public.conversation_reads where user_id=p_guest
    on conflict(conversation_id,user_id) do update set last_read_seq=least(conversation_reads.last_read_seq,excluded.last_read_seq);
  delete from public.conversation_reads where user_id=p_guest;
  update public.messages m set client_key=null where sender_id=p_guest and exists(select 1 from public.messages t where t.sender_id=p_target and t.client_key=m.client_key);
  update public.messages set sender_id=p_target where sender_id=p_guest;
  update public.chat_attachments set customer_id=p_target where customer_id=p_guest;
  update public.chat_attachments set owner_id=p_target where owner_id=p_guest;
  update public.conversation_reports set reporter_id=p_target where reporter_id=p_guest;
  update public.rescue_reports set reporter_id=p_target where reporter_id=p_guest;
  update public.rescue_assignments set volunteer_id=p_target where volunteer_id=p_guest;
  update public.role_requests r set status='withdrawn',decision_reason='Duplicate pending request closed when the adopter combined accounts.'
    where user_id=p_guest and status='pending' and exists(select 1 from public.role_requests t where t.user_id=p_target and t.organization_id=r.organization_id and t.status='pending');
  update public.role_requests set user_id=p_target where user_id=p_guest;
  insert into public.memberships(user_id,organization_id,role,approved_by)
    select p_target,organization_id,role,approved_by from public.memberships where user_id=p_guest and role in ('adopter','volunteer') on conflict do nothing;
  delete from public.memberships where user_id=p_guest;
  update public.notifications set user_id=p_target where user_id=p_guest;
  delete from public.adopter_profiles where user_id=p_guest;
  v_summary:=jsonb_build_object('applications',v_apps,'messages',v_messages,'saved_pets',v_saved,'duplicates_closed',v_duplicates,'target_id',p_target);
  insert into private.account_merges(guest_id,target_id,summary,archived_profile,archived_drafts) values(p_guest,p_target,v_summary,v_profile,v_drafts);
  update public.profiles set merged_into=p_target where id=p_guest;
  insert into public.audit_events(actor_id,action,entity_type,entity_id,metadata)
    values(p_target,'guest_account_merged','user',p_target,jsonb_build_object('guest_id',p_guest,'summary',v_summary));
  return v_summary;
end; $$;
revoke all on function public.merge_guest_account_records(uuid,uuid) from public,anon,authenticated;
grant execute on function public.merge_guest_account_records(uuid,uuid) to service_role;
create function public.get_my_account_merges() returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('summary',summary,'created_at',created_at,'guest_profile',archived_profile,'guest_drafts',archived_drafts) order by created_at desc),'[]')
  from private.account_merges where target_id=(select auth.uid());
$$;
revoke all on function public.get_my_account_merges() from public,anon;
grant execute on function public.get_my_account_merges() to authenticated;
alter function public.get_conversation(uuid) set schema private;
alter function private.get_conversation(uuid) rename to get_conversation_before_merge;
revoke all on function private.get_conversation_before_merge(uuid) from public,anon,authenticated,service_role;
create function public.get_conversation(p_id uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  select private.get_conversation_before_merge(coalesce((select conversation_id from private.conversation_aliases where old_id=p_id),p_id));
$$;
revoke all on function public.get_conversation(uuid) from public,anon;
grant execute on function public.get_conversation(uuid) to authenticated;
