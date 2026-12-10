# User stories

> **Slides:** a story map and one card per epic are in [`cards/user-stories.html`](cards/user-stories.html), with PNGs (2560×1440) in [`cards/png/`](cards/png/).

The stories are grouped into epics along the complaint's life: **Report → Avoid duplicates → Track → Confirm → Stay informed**, plus work that cuts across all of them. The personas are in [PERSONAS.md](PERSONAS.md).

**Priority** (MoSCoW): **M** must · **S** should · **C** could
**Status:** ✅ built in this repo · 🟡 built with demo data (needs the shared backend) · ⏳ planned

## Story map

```
 REPORT              AVOID DUPLICATES      TRACK                CONFIRM              STAY INFORMED
 ─────────────────── ───────────────────── ──────────────────── ──────────────────── ──────────────────
 US-01 Photo         US-05 Duplicate alert US-08 Tracking ID    US-12 Yes, fixed     US-15 Alerts list
 US-02 Auto GPS      US-06 Nearby map      US-09 Timeline       US-13 No → reopen    US-16 Push / SMS
 US-03 One-tap cat.  US-07 Add my support  US-10 Before/after   US-14 Home banner    US-17 Help & FAQ
 US-04 Anonymous                           US-11 Filters/stats
 ──────────────────────────────────────────────────────────────────────────────────────────────────────
 ACROSS ALL: US-18 Urdu right to left · US-19 Accessibility · US-20 Saved on device · US-21 Android app
 CITY SIDE:  US-22 Routing · US-23 Priority by support · US-24 After photo · US-25 Escalation · US-26 Abuse limits
```

## Epic 1: Report a problem in seconds

### US-01 Report with a photo · M · ✅
**As** Rafiq, **I want** to report a problem by taking a photo, **so that** I don't have to describe it in writing.
- **Given** I tap "Report a New Issue", **then** I can choose **Camera** (opens the rear camera) or **Gallery**.
- **Given** I picked a photo, **then** the sheet moves to step 2 of 3 and shows the photo.
- The hint says "That is all the typing you need." There is no text field anywhere in the flow.

### US-02 Location is detected automatically · M · ✅
**As** Ayesha, **I want** my location filled in for me, **so that** I don't have to type an address.
- **Given** I added a photo, **then** GPS is requested and I see the area name, coordinates and accuracy (±m).
- **Given** GPS is slow or denied, **then** an approximate location is used and I see "Approximate location, move the pin if needed".
- I must tap **Confirm location** before choosing a category.

### US-03 Choose the category in one tap · M · ✅
**As** Rafiq, **I want** large, colour-coded categories, **so that** I can recognise the right one without reading much.
- There are six categories: Garbage, Sewerage, Streetlight, Road / pothole, Open manhole, Other. Each has a colour dot and is at least 52 px tall.
- **Submit complaint** stays disabled until a category is chosen.
- **When** I submit, **then** I see "Complaint received", a tracking ID, the department it was routed to and "fix within 3 days".

### US-04 Report anonymously · M · ✅
**As** Sana, **I want** to hide my name and number, **so that** I can report without fear.
- The report sheet has a "Report anonymously" checkbox. It starts ticked when "Always report anonymously" is on in my profile.
- An anonymous complaint is saved with `anon: true` and still gets a tracking ID I can follow.

## Epic 2: Avoid duplicate reports

### US-05 Warning when it's already reported · M · ✅
**As** Sana, **I want** to know if my neighbour already reported this, **so that** we don't split attention.
- **Given** an unresolved complaint of the **same category within 300 m**, **when** I pick that category, **then** "Already reported nearby" appears with its ID, its distance and the number of residents affected.
- **Submit** stays disabled until I choose **Add my support** or **Mine is different, continue**.

### US-06 See nearby issues on a map · S · ✅
**As** Ayesha, **I want** a map of problems around me, **so that** I know what's already being handled.
- Home shows a small map and "N issues within 2 km". The Map tab shows a bigger map with pins coloured by category and a legend.
- Tapping a pin shows the category, area, residents affected, department and distance.

### US-07 Add my support · M · ✅
**As** Sana, **I want** to back an existing report, **so that** it gets more weight without a duplicate.
- **When** I tap **Add my support**, **then** the supporter count goes up by **exactly one per citizen**, even if I tap again, and I see "Support added. You will get updates."
- The card then shows "✓ You support this complaint".

## Epic 3: Track the complaint to the fix

### US-08 Tracking ID · M · ✅
**As** Ayesha, **I want** a reference number, **so that** I can follow up or quote it to the helpline.
- IDs follow the format `KHI-YYMM-NNNNN` and are shown in monospace, left to right even in Urdu.

### US-09 Progress timeline · M · ✅
**As** Ayesha, **I want** to see where my complaint is, **so that** I know it hasn't been forgotten.
- The detail screen shows five steps (Submitted → Verified → Assigned → In progress → Resolved) with dates, the current step highlighted and upcoming steps greyed out.
- It also shows the department, the estimated completion date and the latest updates, newest first.

### US-10 Before and after photos · S · ✅
**As** Ayesha, **I want** to compare photos, **so that** I can judge the fix myself.
- My photo appears under **Before**. Until the department uploads one, **After** shows "awaiting after photo".

### US-11 Status counts and filters · S · ✅
**As** Ayesha, **I want** counts by status, **so that** I can see everything at a glance.
- Home shows tiles for Total, Pending, In progress and Resolved. Tapping one opens Complaints with that filter applied.
- An empty filter shows "Nothing here yet".

## Epic 4: The citizen confirms the fix

### US-12 "Yes, it is fixed" · M · ✅
**As** Ayesha, **I want** to confirm the fix, **so that** the complaint closes only when the problem is gone.
- **Given** a complaint in *Verification*, **then** the detail screen asks "Is it actually fixed?".
- **When** I tap **Yes**, **then** I see "Thank you. Complaint closed." and the banner disappears from Home.

### US-13 "No, still a problem" reopens it · M · ✅
**As** Rafiq, **I want** to reject a fake fix, **so that** the city can't close it on paper only.
- **When** I tap **No**, **then** the status becomes *Reopened*, an update "not fixed" is added and I see "Reopened and escalated to the Town Municipal Officer."
- The change is saved and still there after a reload.

### US-14 Home banner asks for confirmation · S · ✅
**As** Ayesha, **I want** to be reminded when a fix is waiting for me, **so that** I don't miss it.
- "One fix needs your confirmation" appears on Home with the title and area, and a **Review** button.

## Epic 5: Stay informed

### US-15 Alerts list · S · 🟡
**As** Ayesha, **I want** one list of all updates, **so that** I don't have to open each complaint.
- The Alerts tab lists updates from my complaints, with confirmation requests first. There is an unread badge on the tab and a "Mark all read" button.

### US-16 Push and SMS updates · S · 🟡 (switches are built, sending is ⏳)
**As** Rafiq, **I want** updates by SMS, **so that** I'm informed without mobile data.
- The profile has switches for push notifications and SMS updates, and they are saved. Sending real messages needs the backend.

### US-17 Help and FAQ · C · ✅
- The profile has expandable FAQs (how long a fix takes, reporting without an account, what to do if the fix is wrong) and the helpline (1339, 8 am to 8 pm).

## Epic 6: Works for everyone

### US-18 Urdu, right to left · M · ✅
**As** Rafiq, **I want** the whole app in Urdu, **so that** I can use it on my own.
- One tap on **اردو** switches every string, the layout direction (`dir="rtl"`) and the font (Noto Nastaliq Urdu). Tracking IDs stay left to right.

### US-19 Accessibility · M · ✅
- Tap targets are at least 44 px. There are visible focus rings, `role` and `aria-*` attributes on tabs, switches, the dialog and the checkbox, and `prefers-reduced-motion` is respected.

### US-20 Saved on the device · M · ✅
**As** Rafiq, **I want** my reports to survive a bad connection, **so that** I don't lose them.
- Complaints, support, verdicts and preferences are saved in `localStorage`. Photos are downscaled to JPEG first.

### US-21 Android app · S · ✅
- The same code runs as a Capacitor app (`pk.shehriawaz.citizen`) with camera and location permissions and the branded launcher icon and splash screen. CI builds a debug APK on every push.

## Epic 7: City side (manager and admin mockups, needs the shared backend)

| ID | Story | Pri. | Status |
|---|---|---|---|
| US-22 | **As** Imran, **I want** complaints routed to a department by category (for example Streetlight → Street Lighting Cell), **so that** nobody has to sort them by hand. | M | ✅ routing in the store |
| US-23 | **As** Imran, **I want** complaints ranked by how many residents support them, **so that** I fix the most important ones first. | S | 🟡 supporter count stored |
| US-24 | **As** Javed, **I want** to upload an after photo and mark the job done, **so that** the citizen is asked to confirm. | M | ⏳ |
| US-25 | **As** Imran, **I want** reopened complaints escalated to me, **so that** failed fixes are visible. | M | 🟡 status and message built |
| US-26 | **As** Imran, **I want** a limit on reports per device and per day, **so that** spam doesn't flood the queue. | C | ⏳ |

## Definition of done

- Every string is in `src/i18n.ts` in **English and Urdu**, and the screen has been checked right to left.
- Lint, tests (`npm test`) and the build pass. Android CI produces an APK.
- Tap targets are at least 44 px, and the layout uses logical CSS properties.
- It follows the [brand guide](BRAND.md): colours, voice and icon style.
