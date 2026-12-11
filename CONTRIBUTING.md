# Contributing to Shehri Awaz

## Get it running (5 minutes)

You need **Node.js 22+** and **Git**.

```bash
git clone https://github.com/SYMOIZ/shehri-awaz.git
cd shehri-awaz
npm install
npm run dev
```

Run `npm run dev:api` in a second terminal, then open http://localhost:5173 and sign in with a demo account from [CREDENTIALS.md](CREDENTIALS.md). No keys are needed; email, AI and maps switch on when you add them (see `.env.example`).

## Make a change

1. Create a branch: `git checkout -b feature/short-name`
2. Make the change. Put text in `src/i18n.ts` in **both English and Urdu**.
3. Check it:
   ```bash
   npm run lint
   npm test
   npm run build
   ```
4. Push the branch and open a pull request against `main`.

Each pull request gets:
- **CI:** lint, tests, a web build and an Android debug APK, downloadable from the run's *Artifacts*
- a **Vercel preview link**

Merging to `main` deploys to production on Vercel.

## Where things are

| Path | What it is |
|---|---|
| `src/App.tsx` | All screens: home, complaints, detail, map, alerts, profile, report sheet |
| `src/data/store.ts` | Data layer: local demo data, or the API once a citizen signs in |
| `src/data/api.ts`, `src/Gate.tsx` | API client, sign-in and registration |
| `api/` | Serverless backend: auth, workflow, AI, SMTP, storage (tests in `api/tests`) |
| `public/staff/` | Manager, admin and employee dashboards (plain JS, no build step) |
| `src/i18n.ts` | English and Urdu strings |
| `src/brand.tsx` | `LogoMark` and the tab bar icons |
| `src/geo.ts` | GPS, distances and map pin placement |
| `android/` | Capacitor Android project |
| `docs/` | Presentation, screenshots, [brand guide](docs/BRAND.md), [personas](docs/PERSONAS.md), [user stories](docs/USER-STORIES.md) |
| `docs/brand/` | Logo files (mark, one-colour, lockups) |

## Rules of thumb

- Keep tap targets at least 44 px, and check every screen in Urdu (right to left).
- Follow the [brand guide](docs/BRAND.md) for colours, icons and wording. Link new features to a story in [USER-STORIES.md](docs/USER-STORIES.md).
- Don't commit keystores or other keys.
