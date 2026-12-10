# Shehri Awaz brand guide

<p align="center"><img src="brand/logo-lockup.svg" width="360" alt="Shehri Awaz: your voice, on the map"></p>

## The idea

**Shehri Awaz** (شہری آواز) means *the citizen's voice*. In Karachi, most civic complaints are made by phone or on paper, and the person who made one rarely hears back. Shehri Awaz ties each complaint to the place where the problem is, keeps it visible until it is fixed, and lets the person who reported it decide whether it really is fixed.

| | English | اردو |
|---|---|---|
| **Name** | Shehri Awaz | شہری آواز |
| **Tagline** | Your voice, on the map. | آپ کی آواز، نقشے پر |
| **Promise** | Report it. Track it. Confirm it. | رپورٹ کریں۔ ٹریک کریں۔ تصدیق کریں۔ |
| **One-liner** | Report a civic problem in three taps, follow it to the fix, and confirm the fix yourself. | تین ٹیپ میں مسئلہ رپورٹ کریں، حل تک پیچھا کریں، اور خود تصدیق کریں۔ |

**Brand values**

1. **Heard:** every report gets a tracking ID, a department and an expected date.
2. **Honest:** a complaint closes only when the citizen confirms the fix. Saying "No" reopens it.
3. **For everyone:** Urdu comes first, nothing needs typing, reports can be anonymous, and it works on a cheap phone.
4. **Together:** neighbours add their support to one report instead of filing duplicates. The more support a report has, the higher it is prioritised.

## Logo

<img src="brand/logo-mark.svg" width="96" alt="App icon"> &nbsp; <img src="brand/logo-mark-mono.svg" width="96" alt="One-colour mark"> &nbsp; <img src="brand/logo-lockup-dark.svg" width="300" alt="Lockup on dark">

The mark is a **map pin** (the place) sending out **two voice waves** (the citizen speaking up). The fainter outer wave shows the voice spreading as more neighbours add their support.

| File | Use |
|---|---|
| [`public/icon.svg`](../public/icon.svg) / [`brand/logo-mark.svg`](brand/logo-mark.svg) | App icon and favicon: the mark on a Night tile |
| [`brand/logo-mark-mono.svg`](brand/logo-mark-mono.svg) | One colour, for print, stamps, SMS headers and fax |
| [`brand/logo-lockup.svg`](brand/logo-lockup.svg) | Mark, wordmark and tagline, on light backgrounds |
| [`brand/logo-lockup-dark.svg`](brand/logo-lockup-dark.svg) | The same lockup on Night |
| [`src/brand.tsx`](../src/brand.tsx) `LogoMark` | In the app (header and desktop intro) |
| `android/app/src/main/res/mipmap-*`, `drawable*/splash.png` | Android launcher icons (adaptive, legacy and round) and splash screens |

**Rules**

- Leave clear space around the mark equal to the height of the pin's hole on every side.
- Smallest sizes: 24 px on screen, 10 mm in print. Below that, drop the outer wave.
- Always set the wordmark as **Shehri** in ink or white and **Awaz** in teal or mint. *Awaz* (voice) is the word we emphasise.
- Don't rotate the pin, recolour the waves with category colours, add a drop shadow, or put the mark on photos without a Night tile.

## Colour

| Token | Hex | Role |
|---|---|---|
| `--night` | `#0d1b1a` | Brand base: hero, dark buttons, app icon tile |
| `--teal` | `#14b8a6` | Primary action ("Report a New Issue"), pin |
| `--teal-d` | `#0f766e` | Links, active tab, progress, text on light backgrounds (passes AA) |
| `--mint` | `#5eead4` | Accents on Night: voice waves, "Awaz", date |
| `--ink` | `#0f1f1d` | Body text |
| `--muted` | `#5b6e6b` | Secondary text |
| `--bg` | `#f2f5f4` | App background |

**Status colours** are kept apart from the brand colours so a status never looks like a button: Pending `#f59e0b`, In progress `#14b8a6`, Resolved `#16a34a`, Reopened `#b3261e`.
**Category colours** are used only for map pins: Garbage `#d97706`, Sewerage `#2563eb`, Streetlight `#8b5cf6`, Road `#a16207`, Open manhole `#e5484d`, Other `#64748b`.

## Typography

| Use | Font |
|---|---|
| English UI and headlines | **Plus Jakarta Sans** 400 to 800. Headlines are 800 with −0.02em letter spacing. |
| Urdu | **Noto Nastaliq Urdu** 400 and 600, with a taller line height (1.8 to 1.9) and no letter spacing |
| Tracking IDs, coordinates, labels | **IBM Plex Mono** 500, always left to right, even inside Urdu text |

## Voice and tone

We write like a helpful neighbour who knows the system, not like a government office.

| Do | Don't |
|---|---|
| "Is it actually fixed?" | "Kindly verify resolution status" |
| "Already reported nearby. Add your support instead." | "Duplicate complaint detected" |
| "Reopened and escalated to the Town Municipal Officer." | "Your request has been forwarded to the concerned authority" |
| Short sentences, plain words, present tense | Passive voice, jargon, blame |

- Every English string has an Urdu translation (`src/i18n.ts`). Urdu is written to be natural, not translated word for word.
- Give numbers, not adjectives: "fix within 3 days", "12 residents affected", "within 300 m".
- Never shame the city or the citizen. Talk about the problem, then the next step.

## Iconography and UI

- Icons are 24 px line icons with a 2 px stroke and rounded joins (`src/brand.tsx`), coloured with `currentColor`.
- Corners: 14 px for buttons, 18 to 22 px for cards, 28 px for sheets. Tap targets are at least 44 px.
- Layouts mirror for right to left: use `inset-inline-*` and `padding-inline-*`, never `left` or `right`.
