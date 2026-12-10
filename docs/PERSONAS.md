# User personas

> **Slides:** presentation cards for every persona are in [`cards/personas.html`](cards/personas.html), with PNGs (2560×1440) in [`cards/png/`](cards/png/).

Shehri Awaz serves two groups: **citizens**, who report problems and confirm fixes, and **the city**, which receives, assigns and fixes them. The citizen app in this repo is built for the first three personas. The other two use the manager and admin mockups, which read the same data.

| | Persona | Role | Main need | Design decisions it drives |
|---|---|---|---|---|
| 🟢 Primary | **Ayesha Khan** | Busy working parent | Know that a complaint is moving | Tracking ID, timeline, estimated date, "Is it actually fixed?" |
| 🟢 Primary | **Muhammad Rafiq** | Low-literacy Urdu speaker | Report without typing or reading English | Urdu first, photo → GPS → one tap, SMS, large buttons |
| 🟡 Secondary | **Sana Baloch** | Student, privacy-minded | Speak up without being exposed | Anonymous mode, Add my support, nearby map |
| 🔵 City side | **Imran Siddiqui** | Town Municipal Officer | Fewer duplicates, clear priorities, proof of work | Supporter counts, routing by category, escalation on reopen |
| 🔵 City side | **Javed Iqbal** | Field supervisor | Know exactly where to go and prove it is done | Pin location, before photo, after photo |

---

## 1. Ayesha Khan, the busy parent who wants follow-through

> "I complained about the garbage three times last year. Nobody ever told me if anyone even read it."

| | |
|---|---|
| **Age / location** | 34, Block 7, Gulshan-e-Iqbal |
| **Work** | Schoolteacher, two children |
| **Phone** | Mid-range Android, 4G, uses WhatsApp, Daraz and Careem every day |
| **Language** | Reads English and Urdu. Uses English for apps. |
| **Time** | 5-minute gaps between classes and the school run |

**Goals**
- Report the overflowing bin outside her children's school before it becomes a health risk.
- See that someone is responsible, and when they plan to fix it.
- Not have to call a helpline and wait on hold.

**Frustrations**
- Complaints "disappear": no reference number, no updates.
- Complaints get marked "resolved" when nothing has changed.
- Long forms that ask her to type an address the city should already know.

**How Shehri Awaz helps:** she gets a tracking ID (`KHI-2611-…`), a department, an estimated date and a five-step timeline. Updates arrive by SMS and in Alerts. A banner on Home asks *"One fix needs your confirmation"*, and the complaint stays open until **she** says it is fixed.

**Success for Ayesha:** she reports in under 30 seconds and never has to chase the complaint.

---

## 2. Muhammad Rafiq, who can't afford to waste time or data

> "میں انگریزی نہیں پڑھ سکتا۔ تصویر کھینچ سکتا ہوں۔"
> *"I can't read English. I can take a photo."*

| | |
|---|---|
| **Age / location** | 58, Korangi No. 5 |
| **Work** | Rickshaw driver |
| **Phone** | Older budget Android, shared with his son, prepaid data bundles, patchy signal |
| **Language** | Urdu (reads slowly), Sindhi at home |
| **Habits** | WhatsApp voice notes, YouTube. Avoids anything that asks him to type. |

**Goals**
- Get the open manhole on his daily route covered before someone falls in.
- Do it in Urdu without help from his son.

**Frustrations**
- English-only apps and forms, small text, tiny buttons.
- Apps that need an account, an email or an OTP before doing anything.
- Losing a half-finished report when the signal drops.

**How Shehri Awaz helps:** one tap switches the whole app to Urdu, laid out right to left. Reporting is **photo → location detected → tap a coloured category**, with no typing at all. Tap targets are at least 44 px. Reports are saved on the phone, and SMS updates reach him even without data.

**Success for Rafiq:** he reports a problem in Urdu without reading or typing a single word of English.

---

## 3. Sana Baloch, the student who wants to speak up safely

> "Everyone in our street sees the same sewage, but nobody reports it. They think someone else will, or they're afraid to give their number."

| | |
|---|---|
| **Age / location** | 22, North Nazimabad |
| **Work** | University student, volunteers with a neighbourhood clean-up group |
| **Phone** | Recent Android, fluent with apps, active on Instagram |
| **Attitude** | Careful about sharing her name and number with officials |

**Goals**
- Report problems without her name or number being visible.
- Get her neighbours to back up one report instead of filing ten.
- Show her group which problems near them are already being handled.

**Frustrations**
- Fear of being harassed or followed up personally.
- Duplicate reports that split attention, so nothing gets prioritised.

**How Shehri Awaz helps:** she can turn on "Always report anonymously" in her profile. The **nearby map** shows existing reports, and **Add my support** counts each resident once. If she starts a report for the same category within 300 m of an open one, the app suggests supporting it instead.

**Success for Sana:** one report with 12 supporters instead of 12 separate reports.

---

## 4. Imran Siddiqui, Town Municipal Officer (city side)

> "I get two hundred complaints a week. Half are the same pothole. I need to know which ten matter most today."

| | |
|---|---|
| **Age / role** | 45, Town Municipal Officer, Gulshan Town |
| **Tools today** | Registers, phone calls, WhatsApp groups, Excel |

**Goals:** see complaints routed to the right department automatically, ranked by how many residents they affect, and meet his targets with proof.
**Frustrations:** duplicates, vague addresses, no evidence of work, being blamed with no data to answer back.
**How Shehri Awaz helps:** reports arrive with an exact GPS position, a photo, a category and a supporter count, and are routed to a department by category. Reopened complaints are escalated to him, so failures are visible.

## 5. Javed Iqbal, field supervisor (city side)

> "Give me the exact spot and a photo. I'll send the team and send you the 'after' picture."

**Goals:** a precise location, a before photo, a way to mark the job done with an after photo.
**Frustrations:** wrong addresses, fixing the same thing twice, no recognition for work done.
**How Shehri Awaz helps:** pin and coordinates (±m accuracy), before and after photos side by side, and a citizen confirmation that counts as proof of work.

---

## Anti-persona

**The bulk spammer or troll:** someone filing many fake or abusive reports. Requiring a photo and GPS at the place, merging duplicates through support, and the planned per-device rate limit all make this harder without adding friction for real users.
