# Entriva

Entriva is an event registration and QR check-in application for free events in Cebu. It was built for the CubeTech Innovations Web Development Internship Assessment, due December 4, 2026.

## Assessment status

Phase 3 is complete. All 12 Level 1 checks and all 10 Level 2 checks passed in the project owner's manual walkthroughs. The Level 2 result was reported November 30, 2026 (Asia/Manila) and builds on the automated Firebase, Chrome, and desktop Excel results. The [acceptance checklist](docs/acceptance.md) separates the completed checks from the additional UI refinements awaiting manual verification.

- Public event discovery and details with live Firestore availability.
- Account-free registration with field validation, duplicate prevention, and transactional capacity checks.
- Digital QR tickets and private retrieval by ticket code and email.
- Firebase staff sign-in by username, protected routes, and sign-out.
- Event-day manual check-in with original timestamps on repeated submissions.
- Organizer attendee list with event totals and search by name or ticket code.
- Organizer event creation, editing, publishing, and closing with server-validated dates and capacity.
- Public waitlist and verified self-cancellation, plus organizer cancellation and explicit FIFO promotion.
- Organizer dashboard, restricted Door staff check-in and undo, and attendee CSV export.
- Keyboard-accessible password visibility, clearer form and ticket errors, and a ticket favicon.

## Stack and layout

The frontend uses React, Vite, Tailwind CSS, React Router, Lucide, `qrcode.react`, and Firebase Authentication. The backend uses Node.js, Express, and the Firebase Admin SDK. All database access goes through the Express JSON API. The staff client supplies a Firebase ID token, and the server verifies the token and checks the associated Firestore staff profile.

| Path | Purpose |
| --- | --- |
| `frontend/src/pages/`, `components/` | Public events, registration, tickets, and staff tools. |
| `frontend/src/services/` | API, Firebase sign-in, staff sessions, and date formatting. |
| `backend/src/routes/`, `middleware/` | REST endpoints, errors, and staff authorization. |
| `backend/src/services/`, `domain/` | Firestore queries and transactions, validation, and Manila calendar dates. |
| `backend/scripts/`, `test/` | Connectivity check, seed, live API verification, and local tests. |

## Local setup

Use Node.js 22.12 or later and npm. Use the existing local configuration in this workspace. From a fresh clone, copy `backend/.env.example` to `backend/.env` and `frontend/.env.example` to `frontend/.env.local`. Fill in the project values locally.

| File | Setting | Purpose |
| --- | --- | --- |
| `backend/.env` | `FIREBASE_PROJECT_ID` | Firebase project ID matching the service account. |
| `backend/.env` | `GOOGLE_APPLICATION_CREDENTIALS` | Service-account file path, relative to `backend/` unless absolute. |
| Backend process | `FIREBASE_SERVICE_ACCOUNT_JSON` | Optional protected JSON alternative to the file. When a complete local configuration is present, its project and credential take precedence over the shell. |
| `backend/.env` | `PORT`, `FRONTEND_URL` | The API defaults to port 5000 and allows `http://localhost:5173` for cross-origin access. |
| `frontend/.env.local` | `VITE_FIREBASE_*` | Public web app configuration. Use the same project as the backend. |
| `frontend/.env.local` | `ENTRIVA_DEV_API_TARGET` | Optional Vite proxy target if the local API port changes. Defaults to `http://127.0.0.1:5000`. |
| `frontend/.env.local` | `VITE_API_URL` | Optional API origin for a separately hosted frontend. Leave blank to use the local proxy. |

Use the existing Spark project, its default Firestore database, and the enabled Email/Password provider. Keep the service-account key under `backend/credentials/`. Client Firestore access stays disabled. The connectivity command checks the database metadata, creates and reads a uniquely named probe, removes it, verifies its absence, and checks Firebase Auth access.

Run from the repository root.

```powershell
npm.cmd --prefix backend ci
npm.cmd --prefix frontend ci
npm.cmd --prefix backend run check:firebase
npm.cmd --prefix backend run seed
npm.cmd --prefix backend test
npm.cmd --prefix frontend run build
```

Start each process in its own terminal.

```powershell
npm.cmd --prefix backend run dev
npm.cmd --prefix frontend run dev
```

Open [Entriva](http://localhost:5173/) and check [API health](http://localhost:5000/api/health). For a phone on the same trusted local network, start Vite with `npm.cmd --prefix frontend run dev -- --host` and use the Network URL it prints.

## Demo data and staff sign-in

| Username | Password source in `backend/.env.seed` | Access |
| --- | --- | --- |
| `organizer` | `SEED_ORGANIZER_PASSWORD` | Manage events, dashboard, private attendee list, cancellation, promotion, CSV, check-in, and undo. |
| `door` | `SEED_DOOR_PASSWORD` | Event selection, manual check-in, counter, and undo using a ticket code for the selected event. |

Use the actual password values from the ignored local file. Share demo passwords with the reviewer privately. From a fresh setup, set a password of 16–72 bytes for each demo account before first seeding. The username form normalizes the username and maps it to the corresponding Firebase Email/Password identity at `entriva.example`. Firebase handles password storage. For existing accounts, use the previously seeded passwords. Rerunning seed preserves them.

The verified fixtures are dated **November 29, 2026**, in Asia/Manila.

| Event | Venue | Time in Cebu | Seed capacity |
| --- | --- | --- | --- |
| Cebu Dev Meetup 2026 | Ayala Center Cebu, Function Room 2 | 6:00 PM–11:59 PM | 30 spots. |
| Cebu Cosplay Social 2026 | SM Seaside City Cebu, Community Hall | 5:00 PM–11:59 PM | 3 spots occupied by fictional attendees. |
| Cebu Check-in Practice | Cebu IT Park, Workshop Room | 12:00 AM–11:59 PM | 2 occupied seats and 3 waitlisted attendees. |

The seed defaults to the current Manila date. Rerun it on the walkthrough day, or set a date in advance and check in on that Manila calendar day. Event IDs are stable by date. Reseeding preserves event times, staff passwords, registration codes, and check-in history. It personalizes only exact original fictional seed rows, keeping their existing lookup email and mobile so saved credentials still work. Newly seeded fictional attendees have distinct test contacts. To repeat an already-used scenario, create a new small-capacity event through Manage events and register fresh test attendees.

```powershell
$env:SEED_EVENT_DATE = '2026-12-04'
npm.cmd --prefix backend run seed
Remove-Item Env:SEED_EVENT_DATE
```

## Firestore and transactions

| Path | Stored fields |
| --- | --- |
| `events/{id}` | Title, description, venue, start/end timestamps, status, capacity, registered, checked-in, waitlisted, and cancelled counts, last issued queue sequence, creator, and timestamps. |
| `registrations/{ticketCode}` | Event ID, name, normalized email, mobile, ticket code, status, registration time, current check-in details, and applicable queue, promotion, and cancellation metadata. |
| `events/{id}/active_emails/{emailHash}` | Maps the SHA-256 digest of the normalized email to its active ticket for that event. |
| `events/{id}/waitlist/{ticketCode}` | Active queue entries with a unique FIFO `sequence` per event. |
| `registrations/{ticketCode}/undo_history/{id}` | Undo actor, undo timestamp, event ID, and previous check-in actor and timestamp. |
| `staff_users/{uid}` | Firebase Auth UID, name, username, email, role, account status, and creation timestamp. |

The active seat count includes Confirmed and Checked in registrations. Waitlisted and Cancelled registrations occupy zero seats. One active email reservation covers Confirmed, Checked in, and Waitlisted status. Firestore transactions update the event, ticket, email reservation, queue, and undo history together as applicable. Capacity edits read the same event counter as registrations. Existing Level 1 records use their existing ticket document IDs and active email keys.

| Status | Uses a seat | Check-in result | Available transition |
| --- | --- | --- | --- |
| Confirmed | Yes | Checked in | Check in or cancel. |
| Checked in | Yes | Already checked in | Undo to Confirmed. |
| Waitlisted | No | On waitlist — not confirmed | Organizer promotion or cancellation. |
| Cancelled | No | Cancelled | Register again with a new ticket code. |

Waitlist entry increments a sequence on the event document. Promotion reads the lowest remaining sequence, checks capacity, and retains that attendee's lookup code as the confirmed QR payload. The sequence resolves equal timestamp cases. Cancellation releases the email reservation and seat or queue position as appropriate. Promotion is an explicit organizer operation. Repeated cancellation returns the cancelled registration without releasing another seat. After cancellation the same email can register with a new code.

Check-in is limited to the event's Manila date. Repeated check-in returns the first timestamp. Undo returns a Checked in registration to Confirmed, records the prior check-in and staff attribution, and leaves the seat occupied. A stale undo submitted from the UI is rejected if the check-in changed. Organizer lists compute totals from the same registration snapshot, and the dashboard and Door counter use the transactionally maintained event counters. Queries use Firestore's single-field indexes on `endsAt`, `startsAt`, `eventId`, and queue `sequence`.

## Level 2 API routes

| Method and path | Access |
| --- | --- |
| `POST /api/events/:eventId/waitlist` | Public waitlist entry when full. |
| `POST /api/tickets/cancel` | Public with matching ticket code and registration email. |
| `GET`, `POST /api/staff/manage/events` | Organizer event list and creation. |
| `GET`, `PUT /api/staff/manage/events/:eventId` | Organizer event details and editing. |
| `POST /api/staff/manage/events/:eventId/status` | Organizer publish or close. |
| `POST /api/staff/events/:eventId/registrations/:ticketCode/cancel` | Organizer cancellation. |
| `POST /api/staff/events/:eventId/waitlist/promote` | Organizer promotion of the first active entry. |
| `POST /api/staff/events/:eventId/undo-check-in` | Staff with a matching event and checked-in ticket code. |
| `GET /api/staff/events/:eventId/check-in-count` | Organizer and Door staff. |
| `GET /api/staff/dashboard` | Organizer. |
| `GET /api/staff/events/:eventId/attendees.csv` | Organizer. |

## Verification and walkthrough

Run the live API suites after seeding and installing both workspaces. They sign in with the demo accounts, create uniquely named temporary Firestore fixtures, test the actual API, and remove those fixtures.

```powershell
npm.cmd --prefix backend run test:live
npm.cmd --prefix backend run test:level2
```

1. From [Home](http://localhost:5173/), open [Events](http://localhost:5173/events) in a 390 px viewport. Open the cosplay event. It should say **Full**, show zero spots, and disable **Register**.
2. Open the meetup and select **Register**. Submit empty fields, then try a bad email and a 10-digit mobile number. Look for field-level errors. Submit a fictional name, an unused email, and an 11-digit number starting with 09.
3. On **Your ticket**, compare the printed code with the result from an ordinary phone QR reader. Keep the code and email, refresh the page, then use [Find my ticket](http://localhost:5173/find-ticket) to retrieve it. Try a wrong code and a wrong email separately. Both should show **Ticket not found**. Try registering again with the same email in different letter case.
4. While signed out, open [Check-in](http://localhost:5173/staff/check-in) or [Attendees](http://localhost:5173/staff/attendees). Both redirect to [Staff sign-in](http://localhost:5173/staff/sign-in). Sign in as `organizer` using the password source above.
5. On the meetup’s Manila date, select it and submit the ticket code. Verify the green **Checked in** result and attendee name, then submit it again to see the yellow result and original time. A made-up code and a real ticket from the cosplay event should each produce red **Invalid ticket**. Get a cosplay code from its organizer attendee list.
6. Select the meetup in [Attendees](http://localhost:5173/staff/attendees). Compare the registered and check-in totals with the table, search by name and ticket code, then sign out. A Door staff session can check in tickets while the attendee list requires an Organizer.
7. For a date-rule check, seed a different future Manila day, register for that meetup, select the same dated event in staff check-in, and try the ticket before that day. Expect **Check-in is closed today**. The live API test covers this and a direct request to a full event.

### Level 2 walkthrough

The manual walkthrough confirmed cross-event ticket rejection, promotion with the original code and a QR ticket, and Firestore undo history with the previous check-in timestamp, original staff ID, undo timestamp, and organizer ID. Dashboard statistics matched the exported records, and the CSV opened in Microsoft Excel. Draft publishing also passed. The initial visibility issue came from an event whose end time had already passed, so it was excluded from upcoming discovery.

1. Sign in as `organizer`. In [Manage events](http://localhost:5173/staff/events), try saving an event whose end time precedes its start time and a capacity of zero. Fix the fields and choose an event end time that has yet to pass. Save as **Draft**, verify the event is hidden from public discovery and direct event details, then publish it and verify it appears. After filling two seats in a test event, try reducing capacity to one.
2. Open [Events](http://localhost:5173/events) and select the dated **Cebu Check-in Practice**. Confirm **Full**, then join the waitlist with a new test identity. The initial seed gives the new entry position #4. Verify that the lookup code has no QR. Use [Find my ticket](http://localhost:5173/find-ticket) to retrieve it and [Check-in](http://localhost:5173/staff/check-in) to verify **On waitlist — not confirmed**.
3. In [Attendees](http://localhost:5173/staff/attendees), select that event and cancel one Confirmed demo attendee or look up their ticket and confirm cancellation with their registration email. Verify one spot opens, the cancelled code returns **Cancelled**, and the first waiter stays waitlisted until you choose **Promote next attendee**. Use the first waiter's existing code and email to retrieve their confirmed QR. Verify the queue renumbers.
4. On the event's Manila date, check in the promoted ticket. Verify the counter increases once and cancellation is rejected. Confirm **Undo check-in**, verify the counter decreases, then check in again. The live test verifies the preserved previous timestamp, original staff UID, undo actor, and undo timestamp in Firestore.
5. Compare [Dashboard](http://localhost:5173/staff/dashboard) with the Attendees list. Check that no-shows appear after the start. Export CSV and open it in Microsoft Excel. For leading-zero mobile numbers, import the CSV through **Data → From Text/CSV** and set **Mobile number** to **Text**. The export uses UTF-8 BOM, quotes all cells, and escapes spreadsheet formula prefixes. [Microsoft CSV guidance](https://support.microsoft.com/en-us/excel/opening-csv-utf-8-files-correctly-in-excel)
6. Close a disposable event, then verify registration and promotion are blocked. Sign in as `door` and confirm that Check-in and Undo are available while organizer routes deny access.

The password visibility toggle, favicon, and refined sign-in and ticket feedback beyond the acceptance checks have automated Chrome coverage. Manual verification of those refinements is pending.

## Known limitations

Phase 3 runs locally. Excel users can import the mobile number column as Text to preserve leading zeros. Waitlisted attendees check their status through Find my ticket. Camera check-in, email notifications, general audit logs, and production deployment are reserved for Level 3.
