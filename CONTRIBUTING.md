# Contributing to Shehri Awaz

## Get it running (5 minutes)

You need **Node.js 22+** and **Git**.

```bash
git clone https://github.com/SYMOIZ/shehri-awaz.git
cd shehri-awaz
npm install
npm run dev
```

Open http://localhost:5173. With no `.env.local`, the app runs offline and saves data in the browser. That's enough for UI work.

To use the shared Firebase project, ask the maintainer for the `.env.local` values, or copy `.env.example` and fill in your own Firebase web app config.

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
- a **Firebase Hosting preview link**, posted on the pull request
- a **Vercel preview link**

Merging to `main` deploys to production on both Firebase Hosting and Vercel.

## Where things are

| Path | What it is |
|---|---|
| `src/App.tsx` | All screens: home, complaints, detail, map, alerts, profile, report sheet |
| `src/data/store.ts` | Data layer: Firestore when configured, localStorage otherwise |
| `src/i18n.ts` | English and Urdu strings |
| `src/geo.ts` | GPS, distances and map pin placement |
| `android/` | Capacitor Android project |
| `firestore.rules`, `storage.rules` | Firebase security rules |
| `docs/` | Presentation and screenshots |

## Rules of thumb

- Keep tap targets at least 44 px, and check every screen in Urdu (right to left).
- Don't commit `.env.local`, keystores or service-account keys.
