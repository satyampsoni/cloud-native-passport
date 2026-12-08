# Contributing: skills and guide

This guide is for anyone who wants to contribute to the Cloud Native Community Passport. It lists the skills each part of the project needs, where the code lives, and how to get a change merged.

## Skills by area

Pick the area that matches what you know. You don't need all of them.

| Area | Skills | Where |
| --- | --- | --- |
| Attendee registration | React, forms, mobile UX, accessibility | `app/register/` |
| Organiser desk | React Server Components, server actions, Tailwind | `app/admin/(desk)/`, `app/admin/actions.ts` |
| Sticker rendering | SVG, typography, coordinate geometry (millimetres) | `lib/sticker/`, `config/sticker-template.json` |
| Printing | Browser printing (`@page`), PDF (pdf-lib), CUPS (`lp`, `lpstat`), label printers | `lib/printing/`, `components/print/`, `app/api/admin/print/` |
| Data and security | PostgreSQL, Supabase (RLS, Storage, Realtime), auth | `supabase/migrations/`, `lib/data/`, `lib/supabase/`, `proxy.ts` |
| Local mode | Node.js file I/O, signed cookies | `lib/data/demo-repo.ts`, `lib/local-store.ts`, `lib/local-auth.ts` |
| Design | Tailwind CSS 4, CNCF brand (blue `#0086FF` on white), motion | `app/globals.css`, `components/` |
| Testing | Vitest, TypeScript | `tests/` |
| Documentation | Clear technical writing | `README.md`, `docs/` |

## Set up

```bash
git clone https://github.com/satyampsoni/cloud-native-passport.git
cd cloud-native-passport
npm install
npm run dev
```

The app runs in local mode with sample attendees. Sign in at `/admin/login` with `admin@cncg.local` / `passport-desk`.

Useful settings for `.env.local` while developing:

| Variable | Effect |
| --- | --- |
| `LOCAL_SEED=false` | Start with an empty desk |
| `LOCAL_PERSIST=false` | Keep data in memory only |
| `DIRECT_PRINT_DRY_RUN=true` | Direct printing writes PDFs to `.data/print-spool/` instead of printing |

## Things to know first

- **This is Next.js 16.** Several APIs differ from older versions: `proxy.ts` replaces middleware, `cacheComponents` is on (request data must sit inside `<Suspense>`), and page props are typed with `PageProps<"/route">`. Read the bundled docs in `node_modules/next/dist/docs/` before changing routing or data fetching.
- **One renderer for everything.** `lib/sticker/render.ts` produces the SVG used for the screen preview, browser printing and PDFs. Change positions in the template, not in print code.
- **Millimetres everywhere.** Sticker coordinates are millimetres from the top-left corner; font sizes are points; text `y` is the baseline.
- **Server-only secrets.** Anything that reads secrets imports `server-only`. Never pass the Supabase secret key or admin data to client components.
- **Every admin action checks the session.** Server actions call `requireAdmin()`; route handlers call `adminOrNull()`.
- **Two repositories, one interface.** New data operations go in `lib/data/types.ts` and must be implemented in both `supabase-repo.ts` and `demo-repo.ts`.

## Making a change

1. Fork the repository and create a branch: `feat/short-description` or `fix/short-description`.
2. Make the change and add or update tests in `tests/`.
3. Run the checks:
   ```bash
   npm run typecheck && npm run lint && npm test && npm run build
   ```
4. If you changed the sticker layout or rendering, run `npm run samples` and check `samples.html`.
5. Commit with [Conventional Commits](https://www.conventionalcommits.org/): `feat(print): add ZPL driver`, `fix(register): keep photo after edit`.
6. Open a pull request that explains what changed and why, with screenshots for UI changes.

## Pull request checklist

- [ ] Type check, lint, tests and build pass
- [ ] Works on a phone-sized screen (registration) and a laptop (desk)
- [ ] No attendee data, `.env*` files or `.data/` committed
- [ ] New database changes are a new migration in `supabase/migrations/`, never an edit to an old one
- [ ] Docs updated if behaviour or configuration changed

## Ideas to work on

- A Zebra ZPL print driver for thermal label printers
- Rate limiting for `/register`
- Check-in scanning with the passport number
- Translations for the registration form
- Automated browser tests for the registration and printing flows

## Reporting bugs

Open an issue with the steps to reproduce, what you expected, and what happened. For printing problems include the printer model, the print mode and a photo of the label. Never post attendee personal data in issues.
