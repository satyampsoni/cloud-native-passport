<p align="center">
  <img src="public/brand/cncg-new-delhi.png" alt="Cloud Native Community Groups New Delhi" width="160" />
</p>

<h1 align="center">Cloud Native Community Passport</h1>

<p align="center">
  Register attendees, preview their passport, and print personalised 75 × 45 mm passport stickers at
  <strong>Cloud Native New Delhi</strong> events.
</p>

<p align="center">
  <a href="https://github.com/satyampsoni/cloud-native-passport/actions/workflows/ci.yml"><img src="https://github.com/satyampsoni/cloud-native-passport/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
</p>

---

## Features

- **Mobile registration** at `/register`, opened from a QR code. Attendees see a live preview of their passport before they submit.
- **Organiser desk** at `/admin`: live registrations, keyboard search (`/`), edit, issue, delete, print, reprint, bulk print, print history and CSV export.
- **Template editor** to align fields with the passport artwork, calibrate the printer and run test prints.
- **Two ways to print**: the browser print dialog, or straight to a printer connected to the desk computer (no dialog).
- **Two print modes**: full sticker on blank labels, or attendee data only on pre-printed rolls.
- **Local mode** for development and small events (no database needed), or **Supabase** for production.

## Tech stack

Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · Supabase (Postgres, Auth, Realtime, Storage) · SVG rendering · pdf-lib · CUPS · Vitest

## Getting started

Requires Node.js 20.9 or later.

```bash
git clone https://github.com/satyampsoni/cloud-native-passport.git
cd cloud-native-passport
npm install
npm run dev
```

Open <http://localhost:3000/register> for the attendee form and <http://localhost:3000/admin> for the desk.

Without Supabase settings the app runs in **local mode**. Data is saved to `.data/` on your machine and you sign in with `admin@cncg.local` / `passport-desk`. To use your own account, copy `.env.example` to `.env.local` and set `LOCAL_ADMIN_EMAIL` and `LOCAL_ADMIN_PASSWORD`.

Phones on the same Wi-Fi can open the dev server by its network address, for example `http://192.168.1.6:3000/register`.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` / `npm start` | Production build / server |
| `npm test` | Unit tests |
| `npm run typecheck` | TypeScript checks |
| `npm run lint` | ESLint |
| `npm run samples` | Render sample stickers to `samples.html` |

## Documentation

| Guide | Covers |
| --- | --- |
| [Supabase and deployment](docs/supabase.md) | Database setup, admin accounts, data model, security, deploying to Vercel |
| [Printing](docs/printing.md) | Print modes, printer setup, calibration, direct printing |
| [Sticker engine](docs/sticker-engine.md) | Template coordinates, rendering, text fitting, decorative code |
| [Limitations](docs/limitations.md) | Known limitations and assumptions |

## CI/CD

GitHub Actions runs on every push and pull request:

| Workflow | What it does |
| --- | --- |
| [`ci.yml`](.github/workflows/ci.yml) | `npm ci`, lint, typecheck, unit tests and a production build |
| [`deploy.yml`](.github/workflows/deploy.yml) | After CI passes: production deploy to Vercel from `main`, preview deploys for pull requests |
| [`dependabot.yml`](.github/dependabot.yml) | Weekly dependency and action updates |

Deployment needs three repository secrets (**Settings → Secrets and variables → Actions**): `VERCEL_TOKEN`
(from [vercel.com/account/tokens](https://vercel.com/account/tokens)), and `VERCEL_ORG_ID` / `VERCEL_PROJECT_ID`
from `.vercel/project.json` after `vercel link`. Without them the deploy job is skipped and CI still runs.
Runtime configuration (Supabase keys) stays in the Vercel project's environment variables, never in GitHub.

## Contributing

Contributions are welcome. Read **[SKILLS.md](SKILLS.md)** for the skills each area needs, how the code is organised, and the checklist for pull requests.

## Credits

Built for [Cloud Native Community Groups New Delhi](https://community.cncf.io/new-delhi/) by [Satyam Soni](https://github.com/satyampsoni).

Fonts: [Open Runde](https://github.com/lauridskern/open-runde) and [IBM Plex](https://github.com/IBM/plex) (SIL Open Font License 1.1), and Source Code Pro.
