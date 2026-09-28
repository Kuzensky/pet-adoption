create function public.update_my_name(p_full_name text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_name text := regexp_replace(trim(p_full_name), '\s+', ' ', 'g');
begin
  if v_user is null then
    raise exception using errcode = '42501', message = 'Sign in to change your name.';
  end if;
  if length(v_name) < 1 or length(v_name) > 100 then
    raise exception using errcode = '22023', message = 'Name must be between 1 and 100 characters.';
  end if;

  update public.profiles set full_name = v_name where id = v_user;
  if not found then
    raise exception using errcode = 'P0002', message = 'Profile not found.';
  end if;

  update auth.users
    set raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || jsonb_build_object('full_name', v_name)
    where id = v_user;
end; $$;

revoke all on function public.update_my_name(text) from public, anon;
grant execute on function public.update_my_name(text) to authenticated;
