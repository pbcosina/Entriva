# Entriva

Entriva is an event registration and QR check-in application for free events in Cebu. It was built for the CubeTech Innovations Web Development Internship Assessment, due December 4, 2026.

## Assessment status

All 12 Level 1 checks and all 10 Level 2 checks passed in the project owner's manual walkthroughs. Phase 4 adds Level 3 camera scanning, security, organizer tools, and Mailtrap Sandbox integration. Vercel and Render configurations are ready for review. The physical-phone scan, sandbox inbox delivery, and deployed HTTPS walkthrough are pending. See the [acceptance checklist](docs/acceptance.md) for the evidence by test type.

- Public event discovery and details with live Firestore availability.
- Account-free registration with field validation, duplicate prevention, and transactional capacity checks.
- Digital QR tickets and private retrieval by ticket code and email.
- Firebase staff sign-in by username, protected routes, and sign-out.
- Event-day camera and manual check-in with original timestamps on repeated submissions.
- Organizer attendee list with event totals and search by name or ticket code.
- Organizer event creation, editing, publishing, and closing with server-validated dates and capacity.
- Public waitlist and verified self-cancellation, plus organizer cancellation and explicit FIFO promotion.
- Organizer dashboard, organizer-only undo and CSV export, and restricted Door staff check-in.
- Keyboard-accessible password visibility, clearer form and ticket errors, and a ticket favicon.
- Secure random ticket codes, request rate limits, sandbox ticket emails, staff account management, and organizer audit logs.

## Stack and layout

The frontend uses React, Vite, Tailwind CSS, React Router, Lucide, `qrcode.react`, jsQR, and Firebase Authentication. The backend uses Node.js, Express, `express-rate-limit`, the Firebase Admin SDK, and the Mailtrap Sandbox HTTP API. Database operations go through Express. Protected routes verify the Firebase ID token and the active role in Firestore.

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
| Backend | `TRUST_PROXY_HOPS` | Defaults to 0. Configure a fixed, verified proxy hop count for public IP limits. |
| Backend | `TICKET_LOOKUP_WINDOW_MS`, `TICKET_LOOKUP_LIMIT` | Public lookup and cancellation limit. Defaults to 40 attempts per 600,000 ms per IP. |
| Backend | `CHECK_IN_WINDOW_MS`, `CHECK_IN_LIMIT` | Check-in limit. Defaults to 120 attempts per 60,000 ms per staff UID. |
| Backend | `MAILTRAP_API_TOKEN`, `MAILTRAP_INBOX_ID`, `MAILTRAP_FROM_EMAIL` | Optional sandbox delivery. Set the token and inbox ID together. The sender defaults to `tickets@entriva.example`. |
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
npm.cmd --prefix frontend test
npm.cmd --prefix frontend run build
```

Start each process in its own terminal.

```powershell
npm.cmd --prefix backend run dev
npm.cmd --prefix frontend run dev
```

Open [Entriva](http://localhost:5173/) and check [API health](http://localhost:5000/api/health). For manual workflows on a phone on the same trusted network, start Vite with `npm.cmd --prefix frontend run dev -- --host` and use the Network URL it prints. Camera access requires HTTPS on a phone. Desktop Chrome supports camera access on localhost.

## Demo data and staff sign-in

| Username | Password source in `backend/.env.seed` | Access |
| --- | --- | --- |
| `organizer` | `SEED_ORGANIZER_PASSWORD` | Manage events, dashboard, private attendee list, cancellation, promotion, CSV, check-in, undo, staff accounts, and audit logs. |
| `door` | `SEED_DOOR_PASSWORD` | Event selection, camera and manual check-in, results, and live counter. |

Use the actual password values from the ignored local file. Share demo passwords with the reviewer privately. From a fresh setup, set a password of 16–72 bytes for each demo account before first seeding. The username form normalizes the username and maps it to the corresponding Firebase Email/Password identity at `entriva.example`. Firebase handles password storage. For existing accounts, use the previously seeded passwords. Rerunning seed preserves them.

The seed was verified for **November 30, 2026**, in Asia/Manila. The table lists the initial values for new dated fixtures.

| Event | Venue | Time in Cebu | Seed capacity |
| --- | --- | --- | --- |
| Cebu Dev Meetup 2026 | Ayala Center Cebu, Function Room 2 | 6:00 PM–11:59 PM | 30 spots. |
| Cebu Cosplay Social 2026 | SM Seaside City Cebu, Community Hall | 5:00 PM–11:59 PM | 3 spots occupied by fictional attendees. |
| Cebu Check-in Practice | Cebu IT Park, Workshop Room | 12:00 AM–11:59 PM | 2 occupied seats and 3 waitlisted attendees. |

The seed defaults to the current Manila date. Event IDs are stable by date, and the seed skips existing events and registrations. It preserves names, dates, ticket codes, staff passwords, and check-in history. To repeat a scenario, create a disposable event in **Manage events**, choose today's Manila date and a future end time, and set capacity to one for the last-seat race. The live suites provision and remove separate fixtures automatically.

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
| `staff_users/{uid}` | Firebase Auth UID, name, username, email, role, account status, and creation and access-update timestamps. Firebase Auth manages passwords. |
| `audit_logs/{id}` | ID, actor ID/type/role, action, target ID, optional event ID, server timestamp, and non-sensitive change details. Attendee cancellation uses the registration ID as the actor ID. |

The active seat count includes Confirmed and Checked in registrations. Waitlisted and Cancelled registrations occupy zero seats. The normalized email reservation and event counter are read in the same transaction as ticket creation. Competing final-seat requests retry against the latest count, so a losing request gets **Full** and an option to join the waitlist. Capacity edits, cancellation, promotion, check-in, and undo use the same event document. A competing check-in reads the winning ticket status and returns its original timestamp. Firestore writes each audit entry with the successful operation, and email requests run after the commit.

| Status | Uses a seat | Check-in result | Available transition |
| --- | --- | --- | --- |
| Confirmed | Yes | Checked in | Check in or cancel. |
| Checked in | Yes | Already checked in | Organizer undo to Confirmed. |
| Waitlisted | No | On waitlist — not confirmed | Organizer promotion or cancellation. |
| Cancelled | No | Cancelled | Register again with a new ticket code. |

Waitlist entry increments a sequence on the event document. Promotion reads the lowest remaining sequence, checks capacity, and retains that attendee's lookup code as the confirmed QR payload. The sequence resolves equal timestamp cases. Cancellation releases the email reservation and seat or queue position as appropriate. Promotion is an explicit organizer operation. Repeated cancellation returns the cancelled registration without releasing another seat. After cancellation the same email can register with a new code.

Check-in is limited to the event's Manila date. Repeated check-in returns the first timestamp. Undo returns a Checked in registration to Confirmed, records the prior check-in and staff attribution, and leaves the seat occupied. A stale undo submitted from the UI is rejected if the check-in changed. Organizer lists compute totals from the same registration snapshot, and the dashboard and Door counter use the transactionally maintained event counters. Queries use Firestore's single-field indexes on `endsAt`, `startsAt`, `eventId`, and queue `sequence`.

## API routes

| Method and path | Access |
| --- | --- |
| `POST /api/events/:eventId/waitlist` | Public waitlist entry when full. |
| `POST /api/tickets/cancel` | Public with matching ticket code and registration email. |
| `GET`, `POST /api/staff/manage/events` | Organizer event list and creation. |
| `GET`, `PUT /api/staff/manage/events/:eventId` | Organizer event details and editing. |
| `POST /api/staff/manage/events/:eventId/status` | Organizer publish or close. |
| `POST /api/staff/events/:eventId/registrations/:ticketCode/cancel` | Organizer cancellation. |
| `POST /api/staff/events/:eventId/waitlist/promote` | Organizer promotion of the first active entry. |
| `POST /api/staff/events/:eventId/undo-check-in` | Organizer with a matching event and checked-in ticket code. Phase 4 restricts this operation to organizers. |
| `GET /api/staff/events/:eventId/check-in-count` | Organizer and Door staff. |
| `GET /api/staff/dashboard` | Organizer. |
| `GET /api/staff/events/:eventId/attendees.csv` | Organizer. |
| `POST /api/tickets/lookup` | Public with matching ticket code and email. Shares the public limit with cancellation. |
| `POST /api/staff/events/:eventId/check-in` | Organizer or Door staff. Shared by camera and manual entry, with a per-UID limit. |
| `GET`, `POST /api/staff/manage/accounts` | Organizer account listing and creation. |
| `PUT /api/staff/manage/accounts/:uid` | Organizer updates to role and Entriva access status. |
| `GET /api/staff/audit` | Organizer access to the latest 100 entries. |

### Ticket security and rate limits

New codes contain 128 bits from Node.js `crypto.randomBytes`, represented as 32 uppercase hex characters after `ENT-`. Previously issued 24-hex codes still work. The QR encodes the unmodified code. An exact Firestore document match and the selected event and ticket status determine admission. Public lookup requires the code and the normalized registration email and uses the same **Ticket not found** response for mismatches.

Rate limits return HTTP 429 with `Retry-After`. The public limiter uses Express's resolved IP and groups IPv6 addresses by subnet. The check-in limiter runs after authentication and uses the verified UID. Limits are in memory per process. Verify the complete and fixed proxy path before setting `TRUST_PROXY_HOPS` on Render. At the safe default of 0, clients behind a shared ingress may share a public quota. [Express proxy guidance](https://expressjs.com/guide/behind-proxies/)

### Staff accounts and audit

Create accounts in [Staff accounts](http://localhost:5173/staff/accounts) with a temporary password of 16–72 bytes. Share it privately. Change role and status from the same page. An inactive profile blocks Entriva routes even when the Firebase identity can still authenticate. Access changes are transactional and protect the last active organizer. Firebase Auth provisioning and the Firestore profile commit are separate operations. On a verified profile-creation failure, the backend attempts to remove the new Auth identity.

[Audit log](http://localhost:5173/staff/audit) shows the latest 100 entries and filters by event or action. Logged actions include event creation, edits, publishing and closing, cancellation, promotion, check-in, undo, staff creation, and access changes. New entries start with Phase 4. Existing undo history remains available in Firestore.

## Mailtrap Sandbox setup

1. Open **Email Testing → Sandboxes** in Mailtrap and select a sandbox inbox. Copy its numeric inbox ID and create an API token with access to that sandbox. [Mailtrap setup](https://docs.mailtrap.io/getting-started/email-sandbox)
2. Set `MAILTRAP_API_TOKEN` and `MAILTRAP_INBOX_ID` in the ignored `backend/.env` file. Optionally set `MAILTRAP_FROM_EMAIL`. The first origin in `FRONTEND_URL` supplies the link in the message. Restart Express.
3. Confirm a fictional registration and promote the first waiter on a disposable event. Check the inbox for both messages, verify the event date and time, and follow the **Find my ticket** link using the code and registration email. A promoted attendee uses the same code they were first issued.

The sandbox integration sends confirmed registration and promotion messages. A provider timeout or rejection leaves the confirmed ticket available. The backend records a sanitized warning. Sandbox inbox delivery remains pending until these steps are run with credentials.

## Deployment preparation

The [Render blueprint](render.yaml) and [Vercel configuration](frontend/vercel.json) are ready for review. Automatic Git deployments are disabled in both configurations. Follow these steps after deployment approval.

1. In Render, link the repository and import the blueprint, or create a **Free** Node web service with root `backend`, build command `npm ci`, start command `npm start`, health check path `/api/health`, and Auto-Deploy off. Set `NODE_ENV=production`, the existing `FIREBASE_PROJECT_ID`, protected `FIREBASE_SERVICE_ACCOUNT_JSON`, and the intended Vercel HTTPS origin in `FRONTEND_URL`. Use Render's injected `PORT`. Add the optional Mailtrap settings as protected variables if wanted. [Render web services](https://render.com/docs/web-services)
2. In Vercel, use a Vite project with root `frontend`, build command `npm run build`, and output `dist`. Set `VITE_API_URL` to the Render HTTPS origin with no path. Set the public `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, and `VITE_FIREBASE_APP_ID` from the existing Firebase web app. [Vercel Vite setup](https://vercel.com/docs/frameworks/frontend/vite)
3. Add the actual Vercel hostname to Firebase Authentication **Settings → Authorized domains** if required. Set Render's `FRONTEND_URL` to the exact deployed origin. Compare allowed and unrelated Origin responses from `/api/health`, then verify the trusted ingress hop count before adjusting proxy configuration. [Firebase Auth settings](https://firebase.google.com/docs/auth/faq-and-troubleshooting)
4. Load an event URL and `/staff/check-in` directly on a phone. Confirm HTTPS, sign in, select today's Cebu event, allow camera access, and scan a QR displayed on a second phone. Use a different browser session to confirm the deployed origin, CORS handling, router rewrites, and manual entry. Record the HTTPS URL and actual result in the checklist.

## Verification and walkthrough

Run the live API suites after seeding and installing both workspaces. They sign in with the demo accounts, create uniquely named temporary Firestore fixtures, test the actual API, and remove those fixtures.

```powershell
npm.cmd --prefix backend run test:live
npm.cmd --prefix backend run test:level2
npm.cmd --prefix backend run test:level3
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
6. Close a disposable event, then verify registration and promotion are blocked. Sign in as `door` and confirm Check-in is available and organizer routes and undo are denied.

The password visibility toggle, favicon, and refined sign-in and ticket feedback beyond the acceptance checks have automated Chrome coverage. Manual verification of those refinements is pending.

### Level 3 walkthrough

1. On [Check-in](http://localhost:5173/staff/check-in), choose a current-day Manila event and select **Start camera**. Present a QR from a second screen, hold it in view for a few seconds, then remove it and present the next ticket. Watch the result clear after about two seconds and check the counter. Test **Stop camera**, then deny camera access on a fresh visit and submit a code manually.
2. In two browser sessions, submit registrations with distinct emails for a disposable capacity-one event at the same time. Expect one confirmed ticket and one **Full** response. Scan or submit the winning code from two staff sessions at once. Expect one successful check-in and one repeat with the original time.
3. Try a sequential code, a valid code with its last character changed, and a genuine ticket for another event. Check that admission is denied. Use the automated API suite to verify the throttling response without making repeated requests against the reviewer environment.
4. Sign in as `organizer` and create a disposable Door account. Sign into a separate browser with it, verify organizer routes are denied, then deactivate it in the organizer session and confirm the existing Door session loses Entriva access. Filter **Audit log** by action and by event. Verify undo is available to the Organizer only.
5. Run the Mailtrap inbox and real HTTPS phone checks above once the external services are configured.

## Known limitations

The manual physical-phone camera test, Mailtrap inbox delivery, and production HTTPS walkthrough are pending. The in-memory rate limits reset when the API instance restarts, and the organizer audit page shows the latest 100 entries. Excel users can import the mobile number column as Text to preserve leading zeros.
