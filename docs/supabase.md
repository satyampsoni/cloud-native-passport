# Supabase and deployment

## Supabase setup

1. **Create a project** at <https://supabase.com> (the free tier is enough).
2. **Apply the migration** — either paste `supabase/migrations/20261208000000_init.sql` into *SQL Editor → New query* and run it, or with the CLI:
   ```bash
   npx supabase link --project-ref <ref>
   npx supabase db push
   ```
   This creates the tables, constraints, indexes, views, functions, RLS policies, the two storage buckets and the Realtime publication.
3. **Disable public sign-ups**: *Authentication → Sign In / Providers → Email* → turn off “Allow new users to sign up”. Administrators are invited, not self-registered.
4. **Create administrator accounts**: *Authentication → Users → Add user* (email + password, auto-confirm). Then allow-list each one:
   ```sql
   insert into public.admin_users (user_id)
   select id from auth.users where email = 'organiser@example.org';
   ```
   A signed-in user who is not in `admin_users` sees no data (RLS) and is told so on the login page.
5. **Copy keys** from *Project Settings → API* into `.env.local` (see `.env.example`):
   `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or the legacy anon key) and `SUPABASE_SECRET_KEY` (or the legacy service-role key).
6. Optional: `supabase/seed.sql` inserts three sample attendees into a development project.

### Data model

| Table | Purpose |
| --- | --- |
| `attendees` | Given name, surname, email, normalised email (**unique** — duplicate guard), organisation, private photo path, timestamps |
| `passports` | One per attendee. `passport_number` is generated from a Postgres **sequence**: `DELK8S000001`, `DELK8S000002`, … (unique, race-free). Type `P`, place *New Delhi*, membership *Community Member*, status `pending`/`issued`, `issue_date` (IST calendar date), `issued_at`, `issued_by` |
| `print_jobs` | Passport, mode (`full`/`variable`), status (`submitted` → `printed`/`failed`/`cancelled`), test/reprint flags, request id (idempotency), template version, administrator, created/confirmed timestamps, note. A partial unique index allows **one unconfirmed job per passport** |
| `templates` | Append-only versions: background reference, sticker size, field configuration (JSON), printer offsets; exactly one active |
| `admin_users` | Allow-list of administrator accounts |

Security model:
- RLS is enabled on every table. Only users in `admin_users` can read or modify data; anonymous users can read nothing.
- Registration does **not** use RLS write access: the server calls `register_attendee()` (a `security definer` function executable only by the service role) which inserts the attendee and passport atomically.
- The secret/service-role key is only read in server code (`lib/supabase/server.ts` is guarded by `server-only`).
- Photos live in the private `attendee-photos` bucket (2 MB, JPEG/PNG/WebP, type checked by magic bytes server-side) and are streamed to administrators through `/api/photos/[id]`, which checks the session.
- Duplicate registrations return a generic “already registered” message that reveals no name or passport number.

## Deploying to Vercel

1. Push the repository to GitHub and import it in Vercel (framework preset: Next.js; no build settings to change).
2. Add the environment variables from `.env.example` for Production (and Preview if you use a separate Supabase project). Mark `SUPABASE_SECRET_KEY` as sensitive. Leave `DEMO_MODE` unset.
3. Set `NEXT_PUBLIC_SITE_URL` to the production URL so the QR code points at the right domain.
4. In Supabase *Authentication → URL Configuration*, set the Site URL to the same domain.
5. Deploy, sign in at `/admin/login`, open **QR code** and print the poster.

Or with the CLI: `vercel link`, `vercel env add …`, `vercel --prod`.

If Supabase variables are missing in production the app **fails closed**: registration errors and `/admin` shows a configuration notice; local mode is never enabled implicitly in production.
