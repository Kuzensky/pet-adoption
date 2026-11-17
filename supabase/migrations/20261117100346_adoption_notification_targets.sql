-- Legacy workflow notifications use the exact event context recorded in this
-- transaction. Keep their existing bodies while providing a concrete target.
alter function private.record_event(text,uuid,text,text,text) rename to record_event_with_adoption_updates;
create function private.record_event(p_type text,p_id uuid,p_previous text,p_next text,p_reason text) returns void
language plpgsql security definer set search_path='' as $$
begin
  perform private.record_event_with_adoption_updates(p_type,p_id,p_previous,p_next,p_reason);
  perform set_config('pawlink.event_type',p_type,true);
  perform set_config('pawlink.event_id',p_id::text,true);
end; $$;
create or replace function private.notify(p_user uuid,p_title text,p_body text) returns void
language plpgsql security definer set search_path='' as $$
declare v_id uuid;v_type text:=nullif(current_setting('pawlink.event_type',true),'');
  v_target uuid:=nullif(current_setting('pawlink.event_id',true),'')::uuid;
begin
  if v_type is null or v_type not in ('application','rescue','assignment') then v_type:=null;v_target:=null;end if;
  insert into public.notifications(user_id,title,body,organization_id,target_type,target_id)
    values(p_user,p_title,p_body,nullif(current_setting('pawlink.event_shelter',true),'')::uuid,v_type,v_target) returning id into v_id;
  if exists(select 1 from auth.users where id=p_user and email_confirmed_at is not null and coalesce(email,'')<>'') then
    insert into private.notification_outbox(notification_id) values(v_id);
  end if;
end; $$;
