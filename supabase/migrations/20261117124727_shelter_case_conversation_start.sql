-- A private case gives its owning shelter a reason to contact the reporter or
-- applicant. It does not grant staff a directory of unrelated customers.
alter function public.send_shelter_message(jsonb,uuid) set schema private;
alter function private.send_shelter_message(jsonb,uuid) rename to send_shelter_message_before_case_start;
revoke all on function private.send_shelter_message_before_case_start(jsonb,uuid) from public,anon,authenticated,service_role;
create function public.send_shelter_message(p_payload jsonb,p_key uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_shelter uuid:=(p_payload->>'shelter_id')::uuid;
  v_customer uuid:=coalesce((p_payload->>'customer_id')::uuid,auth.uid());
  v_type text:=nullif(p_payload->>'context_type','');v_context uuid:=nullif(p_payload->>'context_id','')::uuid;
begin
  perform private.require_adopter_profile();
  perform private.require_open_identity(auth.uid());
  if v_customer<>auth.uid() and not exists(select 1 from public.conversations where organization_id=v_shelter and customer_id=v_customer) then
    if not private.has_shelter_role(v_shelter,array['staff','admin']) then
      raise exception using errcode='42501',message='You do not have permission to reply for this shelter.';end if;
    if v_type is null or v_type not in ('rescue','application','appointment') then
      raise exception using errcode='42501',message='Choose an authorized customer case before starting a shelter conversation.';end if;
    perform private.validate_message_context(v_shelter,v_customer,v_type,v_context);
    insert into public.conversations(organization_id,customer_id) values(v_shelter,v_customer)
      on conflict(organization_id,customer_id) do nothing;
  end if;
  return private.send_shelter_message_before_case_start(p_payload,p_key);
end; $$;
revoke all on function public.send_shelter_message(jsonb,uuid) from public,anon;
grant execute on function public.send_shelter_message(jsonb,uuid) to authenticated;
