-- Events and attendance. Organisers scan the QR code on a passport and add the holder to an event.
-- Admin-only: attendees have no direct access.

create table public.events (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(btrim(name)) between 1 and 120),
  event_date  date not null,
  created_at  timestamptz not null default now(),
  created_by  uuid default auth.uid() references auth.users (id) on delete set null
);
create index events_newest_idx on public.events (event_date desc, created_at desc);

create table public.event_attendees (
  event_id    uuid not null references public.events (id) on delete cascade,
  attendee_id uuid not null references public.attendees (id) on delete cascade,
  added_at    timestamptz not null default now(),
  added_by    uuid default auth.uid() references auth.users (id) on delete set null,
  primary key (event_id, attendee_id)
);
create index event_attendees_attendee_idx on public.event_attendees (attendee_id);

alter table public.events enable row level security;
alter table public.event_attendees enable row level security;

create policy "admins manage events" on public.events
  for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admins manage attendance" on public.event_attendees
  for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

revoke all on public.events, public.event_attendees from anon;
