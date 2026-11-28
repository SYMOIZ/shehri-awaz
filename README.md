# Shehri Awaz: Citizen app

The citizen app for Shehri Awaz, built from the `Citizen Dashboard.dc.html` design. Citizens report civic problems in Karachi, track each one to a fix, and confirm or reject the fix. It works in English and Urdu (right to left).

- **Home:** status counts, a banner when a fix needs your confirmation, your complaints, and a map of nearby issues
- **Complaint detail:** a progress timeline, before and after photos, updates, and an "Is it actually fixed?" check
- **Map:** shows issues others have reported; **Add my support** stops duplicate reports
- **Report:** camera or gallery photo → GPS location → category, with a warning when the same problem is already reported within 300 m → tracking ID
- **Alerts, profile, help:** notification and SMS settings, always-anonymous reporting, and FAQs

The same code runs as a website on Vercel and as an Android app built with Capacitor. Firebase provides the database (Firestore) only.

**Live:** Vercel production (see the repo's *Deployments*) · Android APK: open the latest [CI run](../../actions/workflows/ci.yml) → *Artifacts* → `shehri-awaz-debug-apk`

**Quick start:** `npm install` and then `npm run dev`. Details are in [CONTRIBUTING.md](CONTRIBUTING.md).

**Deploying:** push to `main`. Vercel deploys the site and CI builds the APK. Every pull request gets a Vercel preview link.

**Presentation:** [shehri-awaz-presentation.pdf](docs/shehri-awaz-presentation.pdf) · [.pptx](docs/shehri-awaz-presentation.pptx) (6 slides: problem, users, citizen app, managers, complaint lifecycle)

## Screenshots

| Home | Complaint | Confirm the fix | Nearby map |
|---|---|---|---|
| ![Home](docs/screenshots/01-home.png) | ![Complaint detail](docs/screenshots/02-complaint-detail.png) | ![Is it actually fixed?](docs/screenshots/03-verify-fix.png) | ![Nearby map](docs/screenshots/04-nearby-map.png) |

| Report: photo | Alerts | Urdu (right to left) |
|---|---|---|
| ![Report a new issue](docs/screenshots/05-report-photo.png) | ![Alerts](docs/screenshots/06-alerts.png) | ![Urdu](docs/screenshots/07-urdu.png) |

On a wide screen the app shows inside a phone frame:

![Desktop view in Urdu](docs/screenshots/00-desktop.png)

## Data

`src/data/store.ts` uses **Firestore, Storage and anonymous Auth** when the `VITE_FIREBASE_*` variables are set. Without them it runs **offline**: data is saved in `localStorage` under the key `shehri-awaz-db-v1`, the same key the admin and manager mockups use. A complaint uses the same fields as `firebase-service.js` from the design export, so the staff dashboards can read citizen reports.

## Run locally

```powershell
npm install
npm run dev
```

```powershell
npm test
```

```powershell
npm run build
```

To connect to Firebase, copy `.env.example` to `.env.local` and fill in your Firebase web app config.

> On this PC, Smart App Control blocks Rollup's unsigned native binary. `package.json` therefore overrides `rollup` with `@rollup/wasm-node`, which does the same job in WebAssembly.

## Android

`android/` is a Capacitor project with app ID `pk.shehriawaz.citizen`. It asks for camera and location permissions. CI builds the APK. To build one locally, install JDK 21 and the Android SDK, then run:

```powershell
npm run android:debug
```

## CI: `.github/workflows/ci.yml`

| Job | Runs on | What it does |
|---|---|---|
| `web` | every push and pull request | lint, run tests, build, upload `web-dist` |
| `android` | after `web` | `cap sync` and `gradlew assembleDebug`, then upload the **shehri-awaz-debug-apk** artifact |

### Firebase (database only)

1. In the Firebase project, enable **Firestore** and **Authentication → Anonymous**, and add a **Web app**.
2. Deploy the security rules: `npx firebase-tools deploy --only firestore:rules`
3. Add the `VITE_FIREBASE_*` values as GitHub secrets (used by CI) and as Vercel environment variables (used by the site).

Without them, the app runs in offline mode.

## Vercel

`vercel.json` builds with `npm run build` and serves `dist/`. Import the GitHub repo at vercel.com/new, or run `npx vercel --prod`. Add the same `VITE_FIREBASE_*` variables under Project → Settings → Environment Variables to connect Firebase; without them the Vercel site runs in offline mode.

## Security rules

- `firestore.rules`: signed-in citizens can read complaints and create new ones with status `Pending`. On an existing complaint they can only change support, their verdict, the status and the update log. Every other change needs a `staff` custom claim.
- `storage.rules`: only images under 8 MB can be uploaded.
