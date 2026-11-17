create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  customer_id uuid not null references public.profiles(id),
  assigned_staff_id uuid references public.profiles(id),
  restricted boolean not null default false,
  restriction_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(organization_id,customer_id)
);
create index conversations_customer on public.conversations(customer_id,updated_at desc);
create index conversations_assigned on public.conversations(assigned_staff_id);
create index conversations_shelter on public.conversations(organization_id,updated_at desc);
create table public.chat_attachments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  customer_id uuid not null references public.profiles(id),
  owner_id uuid not null references public.profiles(id),
  path text not null unique,
  alt_text text not null check(length(trim(alt_text)) between 1 and 160),
  created_at timestamptz not null default now()
);
create index chat_attachments_owner on public.chat_attachments(owner_id);
create index chat_attachments_customer on public.chat_attachments(customer_id,organization_id);
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  seq bigint generated always as identity unique,
  conversation_id uuid not null references public.conversations(id),
  sender_id uuid references public.profiles(id),
  sender_side text not null check(sender_side in ('customer','shelter','system')),
  body text not null check(length(body) <= 4000),
  attachment_id uuid references public.chat_attachments(id),
  context_type text check(context_type in ('listing','application','rescue','appointment')),
  context_id uuid,
  client_key uuid,
  client_payload jsonb,
  created_at timestamptz not null default now(),
  check ((context_type is null) = (context_id is null)),
  check (length(trim(body)) > 0 or attachment_id is not null),
  unique(sender_id,client_key)
);
create index messages_conversation_page on public.messages(conversation_id,seq desc);
create index messages_sender on public.messages(sender_id);
create index messages_attachment on public.messages(attachment_id);
create table public.conversation_reads (
  conversation_id uuid not null references public.conversations(id),
  user_id uuid not null references public.profiles(id),
  last_read_seq bigint not null default 0 check(last_read_seq>=0),
  primary key(conversation_id,user_id)
);
create index conversation_reads_user on public.conversation_reads(user_id);
create table public.conversation_reports (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id),
  reporter_id uuid not null references public.profiles(id),
  reason text not null check(length(trim(reason)) between 5 and 2000),
  created_at timestamptz not null default now()
);
create index conversation_reports_thread on public.conversation_reports(conversation_id,created_at desc);
create index conversation_reports_reporter on public.conversation_reports(reporter_id);
alter table public.notifications add column target_type text, add column target_id uuid;

create function private.can_read_conversation(p_id uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.conversations c where c.id=p_id and
    (c.customer_id=(select auth.uid()) or private.has_shelter_role(c.organization_id,array['staff','admin'])));
$$;
grant execute on function private.can_read_conversation(uuid) to authenticated;
do $$ declare t text; begin
  foreach t in array array['conversations','messages','conversation_reads','conversation_reports'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from public,anon,authenticated',t);
    execute format('grant select on public.%I to authenticated',t);
  end loop;
end; $$;
create policy conversation_members on public.conversations for select to authenticated using(private.can_read_conversation(id));
create policy message_members on public.messages for select to authenticated using(private.can_read_conversation(conversation_id));
create policy read_receipt_members on public.conversation_reads for select to authenticated using(private.can_read_conversation(conversation_id));
create policy own_reports_or_admin on public.conversation_reports for select to authenticated using(reporter_id=(select auth.uid()) or
  exists(select 1 from public.conversations c where c.id=conversation_id and private.has_shelter_role(c.organization_id,array['admin'])));

create function private.message_dto(p_message public.messages) returns jsonb
language sql stable security definer set search_path='' as $$
  select (to_jsonb(p_message)-'client_payload') || jsonb_build_object(
    'sender_name',case when p_message.sender_side='system' then 'Adoption update' else p.full_name end,
    'attachment',(select jsonb_build_object('id',a.id,'path',a.path,'alt_text',a.alt_text) from public.chat_attachments a where a.id=p_message.attachment_id),
    'context_name',case p_message.context_type
      when 'listing' then (select name from public.pet_listings where id=p_message.context_id)
      when 'application' then (select l.name from public.adoption_applications a join public.pet_listings l on l.id=a.listing_id where a.id=p_message.context_id)
      when 'rescue' then 'Rescue report' end)
  from (select 1) dummy left join public.profiles p on p.id=p_message.sender_id;
$$;
create function private.conversation_dto(p_thread public.conversations) returns jsonb
language sql stable security definer set search_path='' as $$
  select to_jsonb(p_thread)||jsonb_build_object('shelter_name',o.name,'shelter_photo',o.photo_url,
    'customer_name',p.full_name,'assigned_staff_name',s.full_name,
    'unread_count',(select count(*) from public.messages m where m.conversation_id=p_thread.id
      and m.sender_id is distinct from auth.uid() and m.seq>coalesce((select last_read_seq from public.conversation_reads r where r.conversation_id=p_thread.id and r.user_id=auth.uid()),0)),
    'other_read_seq',coalesce((select max(r.last_read_seq) from public.conversation_reads r where r.conversation_id=p_thread.id
      and case when p_thread.customer_id=auth.uid() then r.user_id<>auth.uid()
        and exists(select 1 from public.memberships mem where mem.user_id=r.user_id and mem.organization_id=p_thread.organization_id and mem.role in ('staff','admin'))
        else r.user_id=p_thread.customer_id end),0),
    'last_message',(select private.message_dto(m) from public.messages m where m.conversation_id=p_thread.id order by m.seq desc limit 1))
  from public.organizations o join public.profiles p on p.id=p_thread.customer_id
    left join public.profiles s on s.id=p_thread.assigned_staff_id where o.id=p_thread.organization_id;
$$;
create function public.get_conversations(p_shelter uuid default null,p_before timestamptz default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if p_shelter is not null and not private.has_shelter_role(p_shelter,array['staff','admin']) then
    raise exception using errcode='42501',message='You do not have permission for this shelter inbox.';
  end if;
  return (select coalesce(jsonb_agg(private.conversation_dto(c) order by c.updated_at desc,c.id),'[]')
    from (select * from public.conversations where
      case when p_shelter is null then customer_id=auth.uid() else organization_id=p_shelter end
      and (p_before is null or updated_at<p_before) order by updated_at desc,id limit 40) c);
end; $$;
create function public.get_conversation(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if not private.can_read_conversation(p_id) then raise exception using errcode='42501',message='Conversation not accessible.'; end if;
  return (select private.conversation_dto(c) from public.conversations c where id=p_id);
end; $$;
create function public.find_shelter_conversation(p_shelter uuid,p_customer uuid default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare v_customer uuid:=coalesce(p_customer,auth.uid());
begin
  if auth.uid() is null or (v_customer<>auth.uid() and not private.has_shelter_role(p_shelter,array['staff','admin'])) then
    raise exception using errcode='42501',message='Conversation not accessible.';
  end if;
  return (select private.conversation_dto(c) from public.conversations c where organization_id=p_shelter and customer_id=v_customer);
end; $$;
create function public.get_conversation_messages(p_id uuid,p_before bigint default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if not private.can_read_conversation(p_id) then raise exception using errcode='42501',message='Conversation not accessible.'; end if;
  return (select coalesce(jsonb_agg(private.message_dto(m) order by m.seq),'[]') from
    (select * from public.messages where conversation_id=p_id and (p_before is null or seq<p_before) order by seq desc limit 50) m);
end; $$;

create function private.validate_message_context(p_shelter uuid,p_customer uuid,p_type text,p_id uuid) returns void
language plpgsql stable security definer set search_path='' as $$
begin
  if p_type is null and p_id is null then return; end if;
  if p_type is null or p_id is null or private.entity_shelter(p_type,p_id) is distinct from p_shelter then
    raise exception using errcode='22023',message='The message context does not belong to this shelter.';
  end if;
  if p_type='listing' then
    if not exists(select 1 from public.pet_listings where id=p_id and status='published') and
      not exists(select 1 from public.adoption_applications where listing_id=p_id and adopter_id=p_customer) then
      raise exception using errcode='42501',message='Pet context not accessible.';
    end if;
  elsif p_type='application' then
    if not exists(select 1 from public.adoption_applications where id=p_id and adopter_id=p_customer) then
      raise exception using errcode='42501',message='Application context not accessible.';
    end if;
  elsif p_type='rescue' then
    if not exists(select 1 from public.rescue_reports where id=p_id and reporter_id=p_customer) then
      raise exception using errcode='42501',message='Report context not accessible.';
    end if;
  else raise exception using errcode='22023',message='Unsupported message context.';
  end if;
end; $$;
create function private.notify_conversation(p_user uuid,p_shelter uuid,p_conversation uuid) returns void
language plpgsql security definer set search_path='' as $$
declare v_id uuid;
begin
  insert into public.notifications(user_id,organization_id,title,body,target_type,target_id)
    values(p_user,p_shelter,'New shelter message','Open your conversation to read the message.','conversation',p_conversation) returning id into v_id;
  if exists(select 1 from auth.users where id=p_user and email_confirmed_at is not null and email is not null) then
    insert into private.notification_outbox(notification_id) values(v_id);
  end if;
end; $$;
create function public.send_shelter_message(p_payload jsonb,p_key uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_shelter uuid:=(p_payload->>'shelter_id')::uuid;
  v_customer uuid:=coalesce((p_payload->>'customer_id')::uuid,auth.uid());
  v_type text:=nullif(p_payload->>'context_type',''); v_context uuid:=nullif(p_payload->>'context_id','')::uuid;
  v_body text:=trim(coalesce(p_payload->>'body','')); v_staff boolean;
  v_attachment uuid:=nullif(p_payload->>'attachment_id','')::uuid;
  v_thread public.conversations; v_message public.messages; v_member uuid;
begin
  perform private.require_adopter_profile();
  if p_key is null or length(v_body)>4000 or (v_body='' and v_attachment is null) or v_shelter is null then
    raise exception using errcode='22023',message='Choose a shelter and enter a message of 1 to 4000 characters.';
  end if;
  v_staff:=v_customer<>auth.uid();
  if v_staff and not private.has_shelter_role(v_shelter,array['staff','admin']) then
    raise exception using errcode='42501',message='You do not have permission to reply for this shelter.';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text||p_key::text,0));
  select * into v_message from public.messages where sender_id=auth.uid() and client_key=p_key;
  if v_message.id is not null then
    if v_message.client_payload is distinct from p_payload then raise exception using errcode='PT409',message='Message retry changed. Send it as a new message.'; end if;
    if not private.can_read_conversation(v_message.conversation_id) then raise exception using errcode='42501',message='Conversation not accessible.'; end if;
    return private.message_dto(v_message);
  end if;
  perform private.limit_action('message:'||auth.uid(),30,60);
  perform private.validate_message_context(v_shelter,v_customer,v_type,v_context);
  if v_attachment is not null and not exists(select 1 from public.chat_attachments where id=v_attachment
    and owner_id=auth.uid() and organization_id=v_shelter and customer_id=v_customer) then
    raise exception using errcode='42501',message='This photo does not belong to this conversation.';
  end if;
  if v_staff and not exists(select 1 from public.conversations where organization_id=v_shelter and customer_id=v_customer) then
    raise exception using errcode='42501',message='The customer has not started a conversation with this shelter.';
  end if;
  insert into public.conversations(organization_id,customer_id) values(v_shelter,v_customer)
    on conflict(organization_id,customer_id) do nothing;
  select * into v_thread from public.conversations where organization_id=v_shelter and customer_id=v_customer for update;
  if v_thread.restricted and not v_staff then raise exception using errcode='42501',message='Messaging is paused for this conversation. Your adoption updates are still available.'; end if;
  insert into public.messages(conversation_id,sender_id,sender_side,body,context_type,context_id,client_key,client_payload,attachment_id)
    values(v_thread.id,auth.uid(),case when v_staff then 'shelter' else 'customer' end,v_body,v_type,v_context,p_key,p_payload,v_attachment) returning * into v_message;
  update public.conversations set updated_at=clock_timestamp() where id=v_thread.id;
  if v_staff then perform private.notify_conversation(v_customer,v_shelter,v_thread.id);
  else
    for v_member in select distinct user_id from public.memberships where organization_id=v_shelter and role in ('staff','admin') and user_id<>auth.uid() loop
      perform private.notify_conversation(v_member,v_shelter,v_thread.id);
    end loop;
  end if;
  return private.message_dto(v_message);
end; $$;

create function private.can_read_chat_media(p_path text) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.chat_attachments a where a.path=p_path and
    (a.owner_id=auth.uid() or exists(select 1 from public.messages m where m.attachment_id=a.id and private.can_read_conversation(m.conversation_id))));
$$;
grant execute on function private.can_read_chat_media(text) to authenticated;
alter table public.chat_attachments enable row level security;
revoke all on public.chat_attachments from public,anon,authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
  values('chat-attachments','chat-attachments',false,5242880,array['image/jpeg']);
create policy conversation_photo_read on storage.objects for select to authenticated
  using(bucket_id='chat-attachments' and private.can_read_chat_media(name));
create function public.authorize_chat_upload(p_actor uuid,p_shelter uuid,p_customer uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
  if not exists(select 1 from public.adopter_profiles where user_id=p_actor and completed_at is not null)
    or (p_actor<>p_customer and not exists(select 1 from public.memberships where user_id=p_actor and organization_id=p_shelter and role in ('staff','admin'))) then
    raise exception using errcode='42501',message='You do not have permission to upload to this conversation.';
  end if;
  if not exists(select 1 from public.organizations where id=p_shelter) then raise exception using errcode='22023',message='Choose an existing shelter.'; end if;
  if p_actor=p_customer and exists(select 1 from public.conversations where organization_id=p_shelter and customer_id=p_customer and restricted) then
    raise exception using errcode='42501',message='Messaging is paused for this conversation.';
  end if;
  perform private.limit_action('chat-photo:'||p_actor,30,3600);
end; $$;
create function public.register_chat_attachment(p_actor uuid,p_shelter uuid,p_customer uuid,p_path text,p_alt text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v public.chat_attachments;
begin
  perform public.authorize_chat_upload(p_actor,p_shelter,p_customer);
  if p_path not like p_shelter::text||'/'||p_customer::text||'/%'
    or not exists(select 1 from storage.objects where bucket_id='chat-attachments' and name=p_path) then
    raise exception using errcode='22023',message='Invalid conversation photo path.';
  end if;
  insert into public.chat_attachments(organization_id,customer_id,owner_id,path,alt_text)
    values(p_shelter,p_customer,p_actor,p_path,p_alt) returning * into v;
  return jsonb_build_object('id',v.id,'path',v.path,'alt_text',v.alt_text);
end; $$;
revoke all on function public.authorize_chat_upload(uuid,uuid,uuid),public.register_chat_attachment(uuid,uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.authorize_chat_upload(uuid,uuid,uuid),public.register_chat_attachment(uuid,uuid,uuid,text,text) to service_role;
create function public.mark_conversation_read(p_id uuid,p_seq bigint) returns void
language plpgsql security definer set search_path='' as $$
declare v_seq bigint;
begin
  if not private.can_read_conversation(p_id) then raise exception using errcode='42501',message='Conversation not accessible.'; end if;
  select max(seq) into v_seq from public.messages where conversation_id=p_id and seq<=p_seq;
  if v_seq is null then return; end if;
  insert into public.conversation_reads as r(conversation_id,user_id,last_read_seq) values(p_id,auth.uid(),v_seq)
    on conflict(conversation_id,user_id) do update set last_read_seq=greatest(r.last_read_seq,excluded.last_read_seq);
end; $$;
create function public.report_conversation(p_id uuid,p_reason text) returns void
language plpgsql security definer set search_path='' as $$
begin
  if not private.can_read_conversation(p_id) then raise exception using errcode='42501',message='Conversation not accessible.'; end if;
  perform private.limit_action('chat-report:'||auth.uid(),5,3600);
  insert into public.conversation_reports(conversation_id,reporter_id,reason) values(p_id,auth.uid(),trim(p_reason));
end; $$;
create function public.restrict_conversation(p_id uuid,p_restricted boolean,p_reason text) returns void
language plpgsql security definer set search_path='' as $$
declare v public.conversations;
begin
  select * into v from public.conversations where id=p_id for update;
  if not private.has_shelter_role(v.organization_id,array['admin']) then raise exception using errcode='42501',message='Administrator access for this shelter is required.'; end if;
  if p_restricted is null or length(trim(coalesce(p_reason,''))) not between 5 and 2000 then raise exception using errcode='22023',message='Provide a reason of 5 to 2000 characters.'; end if;
  update public.conversations set restricted=p_restricted,restriction_reason=p_reason,updated_at=clock_timestamp() where id=p_id;
  insert into public.messages(conversation_id,sender_id,sender_side,body) values(p_id,auth.uid(),'system',
    case when p_restricted then 'Messaging paused: ' else 'Messaging reopened: ' end||p_reason);
  insert into public.audit_events(actor_id,action,entity_type,entity_id,metadata)
    values(auth.uid(),'conversation_restriction','organization',v.organization_id,jsonb_build_object('conversation_id',p_id,'restricted',p_restricted));
end; $$;
create function public.assign_conversation(p_id uuid,p_staff uuid default null) returns void
language plpgsql security definer set search_path='' as $$
declare v public.conversations;
begin
  select * into v from public.conversations where id=p_id for update;
  if not private.has_shelter_role(v.organization_id,array['staff','admin']) then raise exception using errcode='42501',message='Staff access for this shelter is required.'; end if;
  if p_staff is not null and not exists(select 1 from public.memberships where user_id=p_staff and organization_id=v.organization_id and role in ('staff','admin')) then
    raise exception using errcode='22023',message='Choose a staff member of this shelter.';
  end if;
  update public.conversations set assigned_staff_id=p_staff where id=p_id;
end; $$;
create function public.get_conversation_reports(p_shelter uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if not private.has_shelter_role(p_shelter,array['admin']) then raise exception using errcode='42501',message='Administrator access for this shelter is required.'; end if;
  return (select coalesce(jsonb_agg(to_jsonb(r)||jsonb_build_object('customer_name',p.full_name) order by r.created_at desc),'[]')
    from public.conversation_reports r join public.conversations c on c.id=r.conversation_id
    join public.profiles p on p.id=c.customer_id where c.organization_id=p_shelter);
end; $$;

do $$ declare f text; begin
  foreach f in array array['get_conversations','get_conversation','find_shelter_conversation','get_conversation_messages',
    'send_shelter_message','mark_conversation_read','report_conversation','restrict_conversation','assign_conversation','get_conversation_reports'] loop
    execute format('revoke all on function public.%I from public,anon',f);
    execute format('grant execute on function public.%I to authenticated',f);
  end loop;
  if exists(select 1 from pg_publication where pubname='supabase_realtime') then
    foreach f in array array['conversations','messages','conversation_reads'] loop
      if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename=f) then
        execute format('alter publication supabase_realtime add table public.%I',f);
      end if;
    end loop;
  end if;
end; $$;
