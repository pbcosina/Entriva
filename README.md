# Entriva

Entriva is an event registration and QR check-in application for free events in Cebu. It was built for the CubeTech Innovations Web Development Internship Assessment, due December 4, 2026.

## Assessment status

Phase 2 implements Level 1. Eleven of the 12 official checks passed. The QR payload was verified with a software decoder, and the physical-phone QR scan is pending. The [acceptance checklist](docs/acceptance.md) tracks browser, API, and physical-device verification. Level 2 awaits approval.

- Public event discovery and details with live Firestore availability.
- Account-free registration with field validation, duplicate prevention, and transactional capacity checks.
- Digital QR tickets and private retrieval by ticket code and email.
- Firebase staff sign-in by username, protected routes, and sign-out.
- Event-day manual check-in with original timestamps on repeated submissions.
- Organizer attendee list with event totals and search by name or ticket code.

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
| `organizer` | `SEED_ORGANIZER_PASSWORD` | Check-in and attendee list. |
| `door` | `SEED_DOOR_PASSWORD` | Check-in. |

Use the actual password values from the ignored local file. Share demo passwords with the reviewer privately. From a fresh setup, set a password of 16–72 bytes for each demo account before first seeding. The username form normalizes the username and maps it to the corresponding Firebase Email/Password identity at `entriva.example`. Firebase handles password storage. For existing accounts, use the previously seeded passwords. Rerunning seed preserves them.

The verified fixtures are dated **November 29, 2026**, in Asia/Manila.

| Event | Venue | Time in Cebu | Seed capacity |
| --- | --- | --- | --- |
| Cebu Dev Meetup 2026 | Ayala Center Cebu, Function Room 2 | 6:00 PM–11:59 PM | 30 spots. |
| Cebu Cosplay Social 2026 | SM Seaside City Cebu, Community Hall | 5:00 PM–11:59 PM | 3 spots occupied by fictional attendees. |

The seed defaults to the current Manila date. Rerun it on the walkthrough day, or set a date in advance and check in on that Manila calendar day. Existing event IDs are stable by date. The seed preserves earlier events, including the Phase 1 accessibility workshop, and skips previously seeded records for the same date.

```powershell
$env:SEED_EVENT_DATE = '2026-12-04'
npm.cmd --prefix backend run seed
Remove-Item Env:SEED_EVENT_DATE
```

## Firestore and transactions

| Path | Stored fields |
| --- | --- |
| `events/{id}` | Title, description, venue, start/end timestamps, status, capacity, registered and checked-in counts, creator, and timestamps. |
| `registrations/{ticketCode}` | Event ID, name, normalized email, mobile, ticket code, status, registration time, check-in time, and check-in staff UID. |
| `events/{id}/active_emails/{emailHash}` | Maps the SHA-256 digest of the normalized email to its active ticket for that event. |
| `staff_users/{uid}` | Firebase Auth UID, name, username, email, role, account status, and creation timestamp. |

Registration reads the event, email reservation, and ticket document in one transaction and creates the registration and reservation alongside the seat counter update. Check-in reads the selected event and ticket, confirms the Manila event day, and updates the ticket and checked-in counter together. A duplicate check-in returns the stored timestamp. The 96-bit random ticket code is the registration document ID. Attendee totals are computed from the same rows shown in the table. Queries use single-field indexes on `endsAt`, `startsAt`, and `eventId`. Firestore stores timestamps as UTC instants, and the app formats them in Asia/Manila.

## Verification and walkthrough

Run the optional live API integration test after seeding and installing both workspaces. It signs in with the demo accounts, creates uniquely named temporary Firestore fixtures, tests the actual API, and removes those fixtures.

```powershell
npm.cmd --prefix backend run test:live
```

1. From [Home](http://localhost:5173/), open [Events](http://localhost:5173/events) in a 390 px viewport. Open the cosplay event. It should say **Full**, show zero spots, and disable **Register**.
2. Open the meetup and select **Register**. Submit empty fields, then try a bad email and a 10-digit mobile number. Look for field-level errors. Submit a fictional name, an unused email, and an 11-digit number starting with 09.
3. On **Your ticket**, compare the printed code with the result from an ordinary phone QR reader. Keep the code and email, refresh the page, then use [Find my ticket](http://localhost:5173/find-ticket) to retrieve it. Try a wrong code and a wrong email separately. Both should show **Ticket not found**. Try registering again with the same email in different letter case.
4. While signed out, open [Check-in](http://localhost:5173/staff/check-in) or [Attendees](http://localhost:5173/staff/attendees). Both redirect to [Staff sign-in](http://localhost:5173/staff/sign-in). Sign in as `organizer` using the password source above.
5. On the meetup’s Manila date, select it and submit the ticket code. Verify the green **Checked in** result and attendee name, then submit it again to see the yellow result and original time. A made-up code and a real ticket from the cosplay event should each produce red **Invalid ticket**. Get a cosplay code from its organizer attendee list.
6. Select the meetup in [Attendees](http://localhost:5173/staff/attendees). Compare the registered and check-in totals with the table, search by name and ticket code, then sign out. A Door staff session can check in tickets while the attendee list requires an Organizer.
7. For a date-rule check, seed a different future Manila day, register for that meetup, select the same dated event in staff check-in, and try the ticket before that day. Expect **Check-in is closed today**. The live API test covers this and a direct request to a full event.

## Known limitations

The physical-phone QR scan is tracked separately from automated QR decoding. Phase 2 runs locally. Staff event editing, waitlists, cancellation, undo, CSV, advanced analytics, camera check-in, emails, audit logs, and deployment are outside Level 1.
