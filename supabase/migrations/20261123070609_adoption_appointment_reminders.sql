alter table public.notifications add column reminder_appointment_id uuid
  references public.adoption_appointments(id) on delete cascade;
create unique index notifications_one_appointment_reminder on public.notifications(reminder_appointment_id)
  where reminder_appointment_id is not null;
create index confirmed_appointment_times on public.adoption_appointments(starts_at)
  where status = 'confirmed';

create function private.issue_appointment_reminders() returns void
language sql set search_path = '' as $$
  insert into public.notifications(user_id, organization_id, title, body, target_type, target_id, reminder_appointment_id)
  select a.adopter_id, a.organization_id, 'Appointment reminder',
    format('Your %s for %s is on %s (Manila time).',
      case a.kind when 'meet_pet' then 'meet and greet' else a.kind end, l.name,
      to_char(a.starts_at at time zone 'Asia/Manila', 'Mon FMDD, YYYY at FMHH12:MI AM')),
    'application', a.application_id, a.id
  from public.adoption_appointments a
  join public.adoption_applications app on app.id = a.application_id
  join public.pet_listings l on l.id = app.listing_id
  where a.status = 'confirmed' and a.starts_at > now() and a.starts_at <= now() + interval '24 hours'
    and not exists (select 1 from public.notifications n where n.reminder_appointment_id = a.id)
  order by a.starts_at, a.id
  for update of a skip locked
  on conflict (reminder_appointment_id) where reminder_appointment_id is not null do nothing;
$$;
revoke all on function private.issue_appointment_reminders() from public, anon, authenticated;

create function private.clear_appointment_reminder() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.notifications where reminder_appointment_id = new.id;
  return new;
end;
$$;
revoke all on function private.clear_appointment_reminder() from public, anon, authenticated;
create trigger clear_appointment_reminder after update of status, starts_at on public.adoption_appointments
  for each row when (old.status = 'confirmed' and
    (new.status <> 'confirmed' or new.starts_at <> old.starts_at))
  execute function private.clear_appointment_reminder();

-- PGlite exercises the delivery function directly. Hosted Postgres provides pg_cron.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('pawlink-appointment-reminders', '* * * * *',
      'select private.issue_appointment_reminders()');
  end if;
end;
$$;
