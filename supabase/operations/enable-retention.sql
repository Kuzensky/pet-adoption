-- PROPOSED POLICY: run only after the shelter owner approves these rules.
-- Scrubs closed rescue contact/location data after 180 days and unsuccessful
-- application answers after one year. This is deliberately not a migration.
do $$ begin
  if exists(select 1 from pg_available_extensions where name='pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('kindred-daily-retention','15 3 * * *','select public.run_retention();');
  end if;
end; $$;
