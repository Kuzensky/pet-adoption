-- The app was renamed from Kindred to PawLink; the seeded shelter follows suit.
update public.organizations
set name = 'PawLink Animal Shelter'
where name = 'Kindred Animal Shelter';
