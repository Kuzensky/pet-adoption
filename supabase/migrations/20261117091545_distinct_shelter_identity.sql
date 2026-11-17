-- PawLink is the platform; the original organization's records and memberships
-- keep their identity while its display name becomes a distinct shelter name.
update public.organizations
set name='Happy Tails Rescue'
where id='00000000-0000-0000-0000-000000000001'
  and name in ('PawLink Animal Shelter','Kindred Animal Shelter');
