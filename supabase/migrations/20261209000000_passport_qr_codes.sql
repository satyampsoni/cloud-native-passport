-- Opaque QR codes for passports.
-- The QR printed on a sticker holds only "CNP1:<code>": 24 random hex characters (96 bits) that map
-- to the passport inside the database. It reveals nothing about the holder and isn't a link; only a
-- signed-in organiser can resolve it (attendee_directory is admin-only under RLS).

alter table public.passports add column qr_code text;

update public.passports set qr_code = upper(encode(extensions.gen_random_bytes(12), 'hex')) where qr_code is null;

alter table public.passports
  alter column qr_code set default upper(encode(extensions.gen_random_bytes(12), 'hex')),
  alter column qr_code set not null,
  add constraint passports_qr_code_key unique (qr_code),
  add constraint passports_qr_code_format check (qr_code ~ '^[0-9A-F]{24}$');

-- Expose it to the desk (columns appended at the end, so the view can be replaced in place).
create or replace view public.attendee_directory with (security_invoker = true) as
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
  lower(concat_ws(' ', a.given_name, a.surname, a.email, p.passport_number, a.organisation)) as search,
  p.qr_code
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

revoke all on public.attendee_directory from anon;
