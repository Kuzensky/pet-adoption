create function public.get_applications() returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(to_jsonb(a)||jsonb_build_object('pet_name',l.name) order by a.created_at desc),'[]'::jsonb)
  from (select * from public.adoption_applications where adopter_id=auth.uid() or private.has_role(array['staff','admin']) order by created_at desc limit 100) a
  join public.pet_listings l on l.id=a.listing_id;
$$;
grant execute on function public.get_applications to authenticated;
