-- Global default privileges can override per-schema REVOKEs. Restrict both, and
-- explicitly revoke access from functions created after the previous allowlist.
alter default privileges revoke execute on functions from public,anon,authenticated;
alter default privileges in schema public revoke execute on functions from public,anon,authenticated;
alter default privileges in schema private revoke execute on functions from public,anon,authenticated;
revoke execute on function public.update_animal_care_record from public,anon;
revoke execute on function public.record_assignment_progress from public,anon;
revoke execute on all functions in schema private from public,anon,authenticated;
grant execute on function private.has_role to authenticated;
grant execute on function private.can_read_pet_media to anon,authenticated;
