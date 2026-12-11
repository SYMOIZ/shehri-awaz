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

The same code runs as a website on Vercel and as an Android app built with Capacitor. There is no backend: complaints are saved on the device.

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

On a wide screen the app shows inside a phone frame:

![Desktop view in Urdu](docs/screenshots/00-desktop.png)

## Data

`src/data/store.ts` keeps complaints in `localStorage` under the key `shehri-awaz-db-v1`, the same key the admin and manager mockups use, so they see citizen reports opened in the same browser. Photos are stored as downscaled JPEG data URLs. A complaint uses the same fields as `firebase-service.js` from the design export, so a shared backend can be added later without changing the screens.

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

## Vercel

`vercel.json` builds with `npm run build` and serves `dist/`. Import the GitHub repo at vercel.com/new, or run `npx vercel --prod`.
