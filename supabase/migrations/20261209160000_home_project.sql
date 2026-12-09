-- The passport's "Membership" line is now "Home project": the cloud native project the attendee
-- picks at registration. The app always writes it on registration; this only fixes the default
-- and existing passports that still carry the old generic value.
alter table public.passports alter column membership set default 'Still exploring';
update public.passports set membership = 'Still exploring' where membership = 'Community Member';
