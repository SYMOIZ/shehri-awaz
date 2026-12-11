# Demo credentials

These accounts exist so the hackathon demo works the moment the app is deployed. They are **demo data on a public repository**: change the passwords or delete the accounts after the event.

| Role | Where to sign in | Username | Password | Name |
|---|---|---|---|---|
| **Client (citizen)** | Mobile app / site root `/` | `client` | `Client@123` | Ayesha Khan |
| **Manager** (Solid Waste Management) | Staff portal `/staff/` | `manager` | `Manager@123` | Bilal Siddiqui |
| **Admin / Management** | Staff portal `/staff/` | `admin` | `Admin@123` | Rubina Haider |
| **Assigned employee** (Solid Waste, field supervisor) | Staff portal `/staff/` | `employee` | `Employee@123` | Kamran Ali |

IDs: `u_client`, `u_mgr_swm`, `u_admin`, `u_emp_kamran`.

New citizens can register themselves from the app (email + password of at least 8 characters). Registering sends a welcome email.

## The rest of the hierarchy

Admin → 5 departments → 1 manager each → field employees.

| Department | Manager (password `Manager@123`) | Employees (password `Employee@123`) |
|---|---|---|
| Solid Waste Management | `manager` | `employee` (Kamran Ali) |
| Street Lighting Cell | `manager.lighting` (Nadia Hussain) | `omar` (Omar Farooqui) |
| Works & Services | `manager.works` (Asif Raza) | `hina` (Hina Mirza) |
| Water & Sewerage Board | `manager.water` (Zainab Malik) | `imran`, `sana`, `faisal`, `tariq` |
| Town Municipal Office | `manager.tmo` (Farhan Qazi) | `rashid` (Rashid Mehmood) |

## Demo script (about 3 minutes)

1. **Client** signs in on a phone, taps *Report a New Issue*, takes or uploads a photo of a streetlight, confirms the location. AI identifies it and picks *Street Lighting Cell*. Submit and note the complaint ID.
2. **Manager** `manager.lighting` signs in at `/staff/`, opens the new complaint, reviews the AI result and assigns it to Omar.
3. **Employee** `omar` sees the assignment, taps *Start work*, then submits a resolution with an after photo.
4. **Client** gets the notification, sees before and after photos, and taps *No, still a problem*. The complaint is reopened.
5. **Manager** reassigns, the employee fixes it again, and the **client** taps *Yes, it is fixed*. The complaint closes.
6. **Admin** shows the final status, the department hierarchy, the map and the email log.

Already seeded: the client has a complaint (*Overflowing garbage bins*) waiting for confirmation, so step 4 can start immediately. Admin → Emails → *Reset demo data* restores the original data so you can run the demo again.
