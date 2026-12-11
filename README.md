<p align="center"><img src="docs/brand/logo-lockup.svg" width="380" alt="Shehri Awaz: your voice, on the map"></p>

# Shehri Awaz (شہری آواز): Citizen app

**Your voice, on the map.** *Report it. Track it. Confirm it.*

In Karachi, civic complaints go into a black box: there is no reference number, no updates, and many complaints are closed "on paper" while the problem is still there. Shehri Awaz lets a citizen report a problem in three taps (**photo → GPS → category**, no typing), follow it to the fix, and decide **themselves** whether it is fixed. Saying "No" reopens the complaint and escalates it to the Town Municipal Officer. It works in English and Urdu (right to left).

| Who it's for | Read more |
|---|---|
| Ayesha (busy parent), Rafiq (low-literacy Urdu speaker), Sana (privacy-minded student), and on the city side, the Town Municipal Officer and field supervisor | [User personas](docs/PERSONAS.md) |
| 26 user stories in 7 epics, with acceptance criteria and build status | [User stories](docs/USER-STORIES.md) |
| Logo, colours, type, voice and tone | [Brand guide](docs/BRAND.md) |
| Slide-ready persona and user story cards (16:9 PNGs) | [docs/cards/png](docs/cards/png/) |

- **Home:** status counts, a banner when a fix needs your confirmation, your complaints, and a map of nearby issues
- **Complaint detail:** a progress timeline, before and after photos, updates, and an "Is it actually fixed?" check
- **Map:** shows issues others have reported; **Add my support** stops duplicate reports
- **Report:** camera or gallery photo → GPS location → category, with a warning when the same problem is already reported within 300 m → tracking ID
- **Alerts, profile, help:** notification and SMS settings, always-anonymous reporting, and FAQs

The same code runs as a website on Vercel and as an Android app built with Capacitor. A serverless backend (`api/`) shares one complaint database between three dashboards.

## Three dashboards, one workflow

| Dashboard | Who | Where | What they do |
|---|---|---|---|
| **Client** (mobile) | Citizens | `/` (installable PWA and Android app) | Register, report with a photo, see it on Google Maps, track status, confirm or reject the fix |
| **Manager** (web + mobile) | Department managers | `/staff/` | Review AI-identified complaints, re-route, assign employees and sites, review finished work |
| **Admin** (web + mobile) | Management | `/staff/` | See every complaint, department, manager and employee, the map, and the email log |
| **Employee** (web + mobile) | Field staff | `/staff/` | Receive assignments, start work, submit a resolution with an after photo |

```
Citizen photo -> AI identifies the issue -> routed to a department -> manager assigns an employee
   -> employee fixes and submits -> citizen is told and confirms or rejects
   -> confirmed: closed   |   rejected: reopened and escalated to the manager
```

Every step sends an email and updates the same record, so all dashboards always show the same status.

**Demo logins are in [CREDENTIALS.md](CREDENTIALS.md).** Set-up of the database, email, AI and maps is in [Configuration](#configuration).

**Live:** Vercel production (see the repo's *Deployments*) · Android APK: open the latest [CI run](../../actions/workflows/ci.yml) → *Artifacts* → `shehri-awaz-debug-apk`

**Quick start:** `npm install` and then `npm run dev`. Details are in [CONTRIBUTING.md](CONTRIBUTING.md).

**Deploying:** push to `main`. Vercel deploys the site and CI builds the APK. Every pull request gets a Vercel preview link.

**Presentation:** [shehri-awaz-presentation.pdf](docs/shehri-awaz-presentation.pdf) · [.pptx](docs/shehri-awaz-presentation.pptx) (23 slides: 9 for the pitch, then an appendix with 5 persona cards and 7 user story cards)

## Screenshots

| Home | Complaint | Confirm the fix | Nearby map |
|---|---|---|---|
| ![Home](docs/screenshots/01-home.png) | ![Complaint detail](docs/screenshots/02-complaint-detail.png) | ![Is it actually fixed?](docs/screenshots/03-verify-fix.png) | ![Nearby map](docs/screenshots/04-nearby-map.png) |

| Report: photo | Alerts | Urdu (right to left) |
|---|---|---|
| ![Report a new issue](docs/screenshots/05-report-photo.png) | ![Alerts](docs/screenshots/06-alerts.png) | ![Urdu](docs/screenshots/07-urdu.png) |

| Client: AI picks the category | Manager: review and assign | Admin: hierarchy | Admin on a phone |
|---|---|---|---|
| ![AI suggestion](docs/screenshots/10-client-ai-report.png) | ![Manager assign](docs/screenshots/11-manager-assign.png) | ![Hierarchy](docs/screenshots/12-admin-hierarchy.png) | ![Admin mobile](docs/screenshots/13-admin-mobile.png) |

On a wide screen the app shows inside a phone frame:

![Desktop view in Urdu](docs/screenshots/00-desktop.png)

## Backend and data

`api/` is a set of Vercel serverless functions (plain Node, no extra dependencies) behind one route, `/api/*`.

| Area | File | Notes |
|---|---|---|
| Routes | `api/_lib/router.js` | auth, complaints, workflow actions, org, stats, emails, photos |
| Workflow | `api/_lib/workflow.js` | assign, route, start, resolve, return, verify, support, plus role checks |
| AI | `api/_lib/ai.js` | Gemini vision with a JSON schema; labelled keyword fallback when no key is set |
| Email | `api/_lib/smtp.js`, `emails.js` | built-in SMTP client (TLS, STARTTLS, AUTH), templates for every event, outbox log |
| Storage | `api/_lib/db.js` | Upstash Redis / Vercel KV over REST; in-memory fallback for local runs |
| Demo data | `api/_lib/seed.js` | demo accounts, 16 complaints with photos and locations (garbage, streetlights, roads, sewerage, manholes, other) |

Complaints keep the same shape the citizen app always used, plus fields for the AI result, assignee and resolution. When a citizen is signed in the app reads and writes through the API and refreshes every 15 seconds; without sign-in it still works offline against local data (this is what the unit tests use).

## Configuration

Copy [.env.example](.env.example) into Vercel's environment variables. Everything is optional except the first two for a real deployment.

| Variable | Switches on |
|---|---|
| `AUTH_SECRET` | Signs login tokens. Set it in production. |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Persistent database (Vercel Storage > Upstash Redis). Without it data lives in server memory and can reset. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Real email for all 7 events. Without it emails are logged in Admin > Emails as `not-configured`. |
| `DEMO_NOTIFY_EMAIL` | Sends mail meant for demo accounts to one real inbox while presenting. |
| `GEMINI_API_KEY` | AI photo identification and routing. |
| `GOOGLE_MAPS_API_KEY` | Live Google Map in the staff portal. Without it a built-in map plus "Open in Google Maps" links are used. |
| `APP_URL` | Link target of the buttons inside emails. |

Admin > Overview shows which of these are connected.

## API

All routes are under `/api`. Everything except `health`, `config` and `auth/*` needs `Authorization: Bearer <token>`.

| Route | Who | Purpose |
|---|---|---|
| `POST auth/register`, `POST auth/login`, `GET me` | all | accounts |
| `POST ai/analyze` | signed in | identify a photo and suggest a department |
| `GET complaints`, `GET complaints/:id` | role-scoped | clients see all (for the map), managers their department, employees their assignments, admin everything |
| `POST complaints` | client | raise a complaint |
| `POST complaints/:id/support` | client | add support to a duplicate |
| `POST complaints/:id/assign`, `route`, `return` | manager, admin | assign an employee, change category and department, send work back |
| `POST complaints/:id/start`, `resolve` | assigned employee | start and submit the resolution |
| `POST complaints/:id/verify` | the client who reported it | `{ "fixed": true }` closes, `false` reopens |
| `GET org`, `GET stats`, `GET employees` | manager, admin | hierarchy and numbers |
| `GET emails`, `POST demo/reset` | admin | email log, restore demo data |
| `GET photos/:id/:kind`, `GET health`, `GET config` | public | photos and status |

## Data

Photos are downscaled JPEGs. Complaints and photos are stored under separate keys so lists stay small.

## Run locally

```powershell
npm install
npm run dev:api    # API on http://localhost:3001 (in a second terminal)
npm run dev        # app on http://localhost:5173, proxies /api to the API
```

Staff portal: http://localhost:5173/staff/ (see [CREDENTIALS.md](CREDENTIALS.md)). For a full production-style run: `npm run build` then `npm run serve:local`.

Backend tests (workflow, role checks, SMTP over TLS and STARTTLS, Gemini):
```powershell
npm run test:api
```

```powershell
npm test
```

```powershell
npm run build
```


> On this PC, Smart App Control blocks Rollup's unsigned native binary. `package.json` therefore overrides `rollup` with `@rollup/wasm-node`, which does the same job in WebAssembly.

## Android

`android/` is a Capacitor project with app ID `pk.shehriawaz.citizen`. It asks for camera and location permissions. CI builds the APK. To build one locally, install JDK 21 and the Android SDK, then run:

```powershell
npm run android:debug
```

## CI: `.github/workflows/ci.yml`

| Job | Runs on | What it does |
|---|---|---|
| `web` | every push and pull request | lint, run tests, run API tests, build, upload `web-dist` |
| `android` | after `web` | `cap sync` and `gradlew assembleDebug`, then upload the **shehri-awaz-debug-apk** artifact |

## Vercel

`vercel.json` builds with `npm run build` and serves `dist/`. Import the GitHub repo at vercel.com/new, or run `npx vercel --prod`.
