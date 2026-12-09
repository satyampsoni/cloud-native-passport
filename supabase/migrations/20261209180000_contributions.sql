-- Links attendees share about the meetups they attended (blog posts, videos, LinkedIn and X posts).
-- Submitted through the public /contribute page via the service role after the passport number and
-- email have been matched; read and moderated by organisers only.

create table public.contributions (
  id          uuid primary key default gen_random_uuid(),
  attendee_id uuid not null references public.attendees (id) on delete cascade,
  kind        text not null check (kind in ('blog', 'video', 'linkedin', 'twitter', 'other')),
  url         text not null check (char_length(url) between 10 and 500 and url ~* '^https?://'),
  -- Canonical form of the link: the same post can only be counted once.
  url_key     text not null unique check (char_length(url_key) between 3 and 500),
  created_at  timestamptz not null default now()
);
create index contributions_attendee_idx on public.contributions (attendee_id);
create index contributions_newest_idx on public.contributions (created_at desc);

alter table public.contributions enable row level security;

create policy "admins manage contributions" on public.contributions
  for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

revoke all on public.contributions from anon;
