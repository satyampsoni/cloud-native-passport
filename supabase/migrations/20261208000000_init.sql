-- Cloud Native Community Passport: schema, constraints, RLS, storage and realtime.
-- Apply with `supabase db push` or paste into the Supabase SQL editor.

-- ---------------------------------------------------------------------------
-- Administrators
-- ---------------------------------------------------------------------------
-- Only users listed here can read or change attendee data. Accounts are created in
-- Supabase Auth (dashboard) and then added with:
--   insert into public.admin_users (user_id) select id from auth.users where email = 'you@example.com';
create table public.admin_users (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admin_users where user_id = (select auth.uid()));
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated, service_role;

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Attendees
-- ---------------------------------------------------------------------------
create table public.attendees (
  id               uuid primary key default gen_random_uuid(),
  given_name       text not null check (char_length(btrim(given_name)) between 1 and 80),
  surname          text not null default '' check (char_length(surname) <= 80),
  email            text not null check (char_length(email) between 3 and 254 and position('@' in email) > 1),
  -- lower(trim(email)); the unique constraint is what prevents duplicate registrations.
  email_normalized text not null check (email_normalized = lower(btrim(email_normalized))),
  organisation     text check (organisation is null or char_length(organisation) <= 120),
  photo_path       text check (photo_path is null or photo_path ~ '^attendees/[0-9a-f-]{36}/[A-Za-z0-9._-]+$'),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint attendees_email_normalized_key unique (email_normalized)
);

create index attendees_created_at_idx on public.attendees (created_at desc);

create trigger attendees_touch before update on public.attendees
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Passports
-- ---------------------------------------------------------------------------
-- Passport numbers come from a sequence, so concurrent registrations can never collide.
-- (A rolled-back insert can consume a number, leaving a harmless gap.)
create sequence public.passport_serial_seq as bigint minvalue 1 maxvalue 999999 no cycle;

create table public.passports (
  id              uuid primary key default gen_random_uuid(),
  attendee_id     uuid not null references public.attendees (id) on delete cascade,
  serial          bigint not null default nextval('public.passport_serial_seq'),
  passport_number text generated always as ('DELK8S' || lpad(serial::text, 6, '0')) stored,
  type            text not null default 'P' check (type ~ '^[A-Z]{1,2}$'),
  membership      text not null default 'Community Member' check (char_length(membership) between 1 and 60),
  place_of_issue  text not null default 'New Delhi' check (char_length(place_of_issue) between 1 and 60),
  status          text not null default 'pending' check (status in ('pending', 'issued')),
  issue_date      date,          -- calendar date in Asia/Kolkata at the moment of issue
  issued_at       timestamptz,
  issued_by       uuid references auth.users (id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint passports_attendee_id_key unique (attendee_id),
  constraint passports_serial_key unique (serial),
  constraint passports_passport_number_key unique (passport_number),
  constraint passports_issue_consistency check (
    (status = 'pending' and issue_date is null and issued_at is null)
    or (status = 'issued' and issue_date is not null and issued_at is not null)
  )
);

alter sequence public.passport_serial_seq owned by public.passports.serial;

create index passports_status_idx on public.passports (status);

create trigger passports_touch before update on public.passports
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Print jobs
-- ---------------------------------------------------------------------------
create table public.print_jobs (
  id               uuid primary key default gen_random_uuid(),
  passport_id      uuid references public.passports (id) on delete cascade,
  mode             text not null check (mode in ('full', 'variable')),
  -- submitted: sent to the browser print dialog, not yet confirmed by an administrator.
  status           text not null default 'submitted' check (status in ('submitted', 'printed', 'failed', 'cancelled')),
  is_test          boolean not null default false,
  is_reprint       boolean not null default false,
  -- One id per click; retries of the same click are idempotent.
  request_id       uuid not null,
  template_version integer not null default 0,
  admin_id         uuid references auth.users (id) on delete set null,
  note             text check (note is null or char_length(note) <= 500),
  created_at       timestamptz not null default now(),
  confirmed_at     timestamptz,
  constraint print_jobs_test_or_passport check (is_test or passport_id is not null),
  constraint print_jobs_confirmation check ((status = 'submitted') = (confirmed_at is null)),
  constraint print_jobs_request_passport_key unique (request_id, passport_id)
);

-- At most one unconfirmed job per passport: prevents accidental double submissions.
create unique index print_jobs_one_open_per_passport
  on public.print_jobs (passport_id) where status = 'submitted' and passport_id is not null;
create index print_jobs_passport_idx on public.print_jobs (passport_id, created_at desc);
create index print_jobs_created_at_idx on public.print_jobs (created_at desc);
create index print_jobs_status_idx on public.print_jobs (status);

-- ---------------------------------------------------------------------------
-- Templates (append-only versions; exactly one active)
-- ---------------------------------------------------------------------------
create table public.templates (
  id                uuid primary key default gen_random_uuid(),
  version           integer not null check (version > 0),
  name              text not null default 'Cloud Native Passport',
  background_path   text not null,   -- public URL or path of the background PNG
  width_mm          numeric(6, 2) not null default 75 check (width_mm > 0 and width_mm <= 300),
  height_mm         numeric(6, 2) not null default 45 check (height_mm > 0 and height_mm <= 300),
  config            jsonb not null check (jsonb_typeof(config) = 'object'),  -- fields, photo, code mask
  print_offset_x_mm numeric(5, 2) not null default 0 check (print_offset_x_mm between -10 and 10),
  print_offset_y_mm numeric(5, 2) not null default 0 check (print_offset_y_mm between -10 and 10),
  is_active         boolean not null default false,
  created_by        uuid references auth.users (id) on delete set null,
  created_at        timestamptz not null default now(),
  constraint templates_version_key unique (version)
);

create unique index templates_one_active on public.templates ((true)) where is_active;

-- ---------------------------------------------------------------------------
-- Views
-- ---------------------------------------------------------------------------
-- security_invoker: the caller's RLS applies, so only admins see rows.
create view public.attendee_directory with (security_invoker = true) as
select
  a.id                        as attendee_id,
  p.id                        as passport_id,
  a.given_name,
  a.surname,
  a.email,
  a.organisation,
  a.photo_path is not null    as has_photo,
  a.created_at,
  a.updated_at,
  p.passport_number,
  p.type,
  p.membership,
  p.place_of_issue,
  p.status,
  p.issue_date,
  p.issued_at,
  lp.status                   as last_print_status,
  lp.created_at               as last_print_at,
  coalesce(pc.printed_count, 0) as printed_count,
  lower(concat_ws(' ', a.given_name, a.surname, a.email, p.passport_number, a.organisation)) as search
from public.attendees a
join public.passports p on p.attendee_id = a.id
left join lateral (
  select j.status, j.created_at from public.print_jobs j
  where j.passport_id = p.id and not j.is_test
  order by j.created_at desc limit 1
) lp on true
left join lateral (
  select count(*)::int as printed_count from public.print_jobs j
  where j.passport_id = p.id and j.status = 'printed'
) pc on true;

create view public.dashboard_stats with (security_invoker = true) as
select
  (select count(*) from public.attendees)::int                                          as total_registrations,
  (select count(*) from public.passports where status = 'pending')::int                 as pending_passports,
  (select count(*) from public.passports where status = 'issued')::int                  as issued_passports,
  (select count(*) from public.print_jobs where not is_test)::int                       as submitted_print_jobs,
  (select count(*) from public.print_jobs where not is_test and status = 'submitted')::int as awaiting_confirmation,
  (select count(*) from public.print_jobs where not is_test and status = 'failed')::int as failed_print_jobs;

-- ---------------------------------------------------------------------------
-- Functions
-- ---------------------------------------------------------------------------
-- Public registration. Called only from the Next.js server with the service-role key
-- (never exposed to browsers). Atomically creates the attendee and their passport.
create or replace function public.register_attendee(
  p_given_name   text,
  p_surname      text,
  p_email        text,
  p_organisation text
)
returns table (result text, attendee_id uuid, passport_number text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_attendee uuid;
  v_number   text;
begin
  insert into public.attendees (given_name, surname, email, email_normalized, organisation)
  values (btrim(p_given_name), btrim(coalesce(p_surname, '')), btrim(p_email), lower(btrim(p_email)),
          nullif(btrim(coalesce(p_organisation, '')), ''))
  on conflict (email_normalized) do nothing
  returning id into v_attendee;

  if v_attendee is null then
    return query select 'duplicate'::text, null::uuid, null::text;
    return;
  end if;

  insert into public.passports (attendee_id) values (v_attendee)
  returning passports.passport_number into v_number;

  return query select 'created'::text, v_attendee, v_number;
end;
$$;

revoke all on function public.register_attendee(text, text, text, text) from public, anon, authenticated;
grant execute on function public.register_attendee(text, text, text, text) to service_role;

-- Issue pending passports. The issue date is the current date in India.
create or replace function public.issue_passports(p_ids uuid[])
returns setof public.passports
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'not authorised' using errcode = '42501';
  end if;
  return query
  update public.passports
     set status = 'issued',
         issued_at = now(),
         issue_date = (now() at time zone 'Asia/Kolkata')::date,
         issued_by = auth.uid()
   where id = any (p_ids) and status = 'pending'
  returning *;
end;
$$;

revoke all on function public.issue_passports(uuid[]) from public, anon;
grant execute on function public.issue_passports(uuid[]) to authenticated;

-- Save a new template version and make it the only active one.
create or replace function public.save_template(
  p_name text,
  p_background_path text,
  p_width_mm numeric,
  p_height_mm numeric,
  p_config jsonb,
  p_offset_x numeric,
  p_offset_y numeric
)
returns public.templates
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_row public.templates;
begin
  if not public.is_admin() then
    raise exception 'not authorised' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtext('public.templates'));
  update public.templates set is_active = false where is_active;
  insert into public.templates (version, name, background_path, width_mm, height_mm, config,
                                print_offset_x_mm, print_offset_y_mm, is_active, created_by)
  values ((select coalesce(max(version), 0) + 1 from public.templates), p_name, p_background_path,
          p_width_mm, p_height_mm, p_config, p_offset_x, p_offset_y, true, auth.uid())
  returning * into v_row;
  return v_row;
end;
$$;

revoke all on function public.save_template(text, text, numeric, numeric, jsonb, numeric, numeric) from public, anon;
grant execute on function public.save_template(text, text, numeric, numeric, jsonb, numeric, numeric) to authenticated;

-- ---------------------------------------------------------------------------
-- Row Level Security: nothing is readable or writable by anonymous users.
-- ---------------------------------------------------------------------------
alter table public.admin_users enable row level security;
alter table public.attendees   enable row level security;
alter table public.passports   enable row level security;
alter table public.print_jobs  enable row level security;
alter table public.templates   enable row level security;

create policy "admins read own membership" on public.admin_users
  for select to authenticated using (user_id = (select auth.uid()));

create policy "admins read attendees"   on public.attendees for select to authenticated using ((select public.is_admin()));
create policy "admins update attendees" on public.attendees for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admins delete attendees" on public.attendees for delete to authenticated using ((select public.is_admin()));

create policy "admins read passports"   on public.passports for select to authenticated using ((select public.is_admin()));
create policy "admins update passports" on public.passports for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "admins read print jobs"   on public.print_jobs for select to authenticated using ((select public.is_admin()));
create policy "admins create print jobs" on public.print_jobs for insert to authenticated
  with check ((select public.is_admin()) and admin_id = (select auth.uid()));
create policy "admins update print jobs" on public.print_jobs for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "admins read templates"   on public.templates for select to authenticated using ((select public.is_admin()));
create policy "admins create templates" on public.templates for insert to authenticated with check ((select public.is_admin()));
create policy "admins update templates" on public.templates for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

revoke all on public.attendees, public.passports, public.print_jobs, public.templates, public.admin_users from anon;
revoke all on public.attendee_directory, public.dashboard_stats from anon;

-- ---------------------------------------------------------------------------
-- Storage
-- ---------------------------------------------------------------------------
-- Attendee photos: private, 2 MB, JPEG/PNG/WebP. Uploaded by the server (service role),
-- read by admins through the app's authenticated /api/photos route.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('attendee-photos', 'attendee-photos', false, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Template backgrounds: public artwork (no personal data), 4 MB, PNG only.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('templates', 'templates', true, 4194304, array['image/png'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "admins read attendee photos" on storage.objects for select to authenticated
  using (bucket_id = 'attendee-photos' and (select public.is_admin()));
create policy "admins write attendee photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'attendee-photos' and (select public.is_admin()));
create policy "admins update attendee photos" on storage.objects for update to authenticated
  using (bucket_id = 'attendee-photos' and (select public.is_admin()));
create policy "admins delete attendee photos" on storage.objects for delete to authenticated
  using (bucket_id = 'attendee-photos' and (select public.is_admin()));

create policy "admins upload templates" on storage.objects for insert to authenticated
  with check (bucket_id = 'templates' and (select public.is_admin()));
create policy "admins update templates" on storage.objects for update to authenticated
  using (bucket_id = 'templates' and (select public.is_admin()));

-- ---------------------------------------------------------------------------
-- Realtime: admins receive inserts/updates (RLS is enforced on the stream).
-- ---------------------------------------------------------------------------
alter publication supabase_realtime add table public.attendees, public.passports, public.print_jobs;
