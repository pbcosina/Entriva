# Entriva

Entriva is an event registration and QR check-in application for free events in Cebu. It is being built for the CubeTech Innovations Web Development Internship Assessment.

## Assessment status

Phase 1 establishes the application foundation. Level 1 acceptance testing starts after the attendee and staff workflows are implemented. No assessment level has been passed yet.

The [acceptance checklist](docs/acceptance.md) tracks the official checks for all three levels and the additional project checks. The submission deadline is **December 4, 2026**.

### Verified foundation

| Check | Result |
| --- | --- |
| Read the live default Firestore database and check Firebase Admin Auth access. | Pass. Firestore Standard in Native mode. |
| Create and rerun the live seed for November 29, 2026 in Manila. | Pass. Two demo accounts and two events created. The repeat run found all four records already present. |
| Sign in with both demo accounts, verify their ID tokens on the server, and read their staff roles. | Pass. Both Firebase Email/Password logins verified. |
| Read both events, the full event’s registrations, and their active email reservations from Firestore. | Pass. The meetup had 30 available spots and all three workshop seats were occupied. |
| Run backend tests and build the frontend. | Pass. Three backend tests and the Vite production build. |
| View the built frontend in Chrome at 390 px and 1440 px. Check for overflow and exercise navigation. | Pass. The home page, in-page link, and fallback route worked at the tested sizes. |

## Technology and architecture

- **Frontend** uses React, Vite, Tailwind CSS, React Router, Lucide, and the Firebase Authentication web SDK.
- **Backend** uses Node.js, Express, the Firebase Admin SDK, and a JSON REST API. The browser will send Firebase ID tokens on protected staff requests.
- **Data** lives in Cloud Firestore. The Express backend handles database operations. Entriva uses the existing Firestore configuration that denies direct client access.
- **Hosting** targets Vercel and Render. The current foundation runs locally.

```text
backend/
  scripts/       Firebase connectivity check and repeatable demo seed
  src/config/    Environment and Firebase Admin setup
  src/domain/    Manila date and registration key functions
  src/app.js     HTTP application
  src/server.js  API entry point
  test/          Node test suite
frontend/
  src/pages/     Public and staff pages
  src/services/  Browser integrations
  src/styles.css Tailwind theme and reusable control styles
docs/
  acceptance.md  Assessment verification checklist
```

## Local setup

Use Node.js 22.12 or later and npm. Existing Entriva workspace configuration can be used directly. In a fresh checkout, copy both `.env.example` files to `backend/.env` and `frontend/.env.local` before filling in values privately.

```powershell
npm --prefix backend ci
npm --prefix frontend ci
npm --prefix backend run check:firebase
npm --prefix backend test
npm --prefix frontend run build
```

If PowerShell blocks the npm script shim, use `npm.cmd` in place of `npm`. If an inherited `FIREBASE_PROJECT_ID` points elsewhere, clear it in the current PowerShell session with `Remove-Item Env:FIREBASE_PROJECT_ID` so the backend uses its local file.

| Location | Setting | Purpose |
| --- | --- | --- |
| Backend | `FIREBASE_PROJECT_ID` | Project ID matching the service account. |
| Backend | `GOOGLE_APPLICATION_CREDENTIALS` | Path to a local Firebase Admin service-account file. Relative paths start in `backend/`. |
| Backend | `FIREBASE_SERVICE_ACCOUNT_JSON` | Protected Render variable containing the service-account JSON. Takes precedence over the local file path. |
| Backend | `PORT`, `NODE_ENV` | Server port and environment. The default local port is 3000. |
| Backend | `FRONTEND_URL` | Comma-separated origins allowed by CORS. The default local origin is `http://localhost:5173`. |
| Frontend | `VITE_FIREBASE_*` | Public Firebase web app configuration from Project settings. |
| Frontend | `VITE_API_URL` | API origin for the attendee and staff flows. |

Use the existing Firebase Spark project with its default Firestore database and enabled Email/Password provider. Keep the service-account JSON under `backend/credentials/` for local use. The connectivity check reads database metadata, performs one Firestore document read, and checks access to Firebase Auth.

Start the server and Vite in separate terminals.

```powershell
npm --prefix backend run dev
npm --prefix frontend run dev
```

Open the Vite URL shown in the terminal. The API health endpoint is `/api/health` on the backend origin.

## Demo seed and staff credentials

In `backend/.env.seed`, supply private passwords of 16 to 72 bytes in `SEED_ORGANIZER_PASSWORD` and `SEED_DOOR_PASSWORD`. Keep this file local and give the reviewer the demo-only passwords privately. The staff usernames are **organizer** and **door**. Their Firebase Email/Password sign-in identifiers are `organizer@entriva.example` and `door@entriva.example` respectively. The planned staff form maps each normalized username to its Firebase email identifier.

```powershell
npm --prefix backend run seed
```

The default seed date is today in Asia/Manila. To seed for a scheduled walkthrough, set `SEED_EVENT_DATE` to that Manila date in `YYYY-MM-DD` format. The seed creates Cebu Dev Meetup 2026 with 30 spots at Ayala Center Cebu, Function Room 2, and Cebu Web Accessibility Lab with all three spots filled by fictional attendees. Run it on the intended check-in date or pass that date explicitly.

Staff UIDs and dated event IDs are stable. Running the seed again for the same date skips existing seed events and preserves their registrations, counters, and staff passwords. Supplying a new date creates a new pair of dated demo events.

## Firestore structure

| Path | Fields and relationships |
| --- | --- |
| `events/{id}` | Title, description, venue, start and end timestamps, capacity, status, counts, creator, and timestamps. |
| `registrations/{ticketCode}` | Unique random ticket code, event ID, name, normalized email, mobile, status, registration time, and check-in attribution. |
| `events/{id}/active_emails/{emailHash}` | Maps a SHA-256 hash of the normalized email to its active registration within that event. |
| `staff_users/{uid}` | Firebase Auth UID, name, username, email, role, creation timestamp, and account status. Firebase Auth manages passwords. |
| `audit_logs/{id}` | Planned for Level 3. Stores actor, action, target, timestamp, and action metadata. |

Times are stored as Firestore timestamps. Manila date and time inputs resolve to UTC instants using UTC+8. Event-day comparisons use the Asia/Manila calendar date.

The seed creates each event, its initial registrations, and its email reservations in a single transaction. The planned registration transaction will read the event and email reservation, then create the ticket and update the seat count together. Check-in will read the ticket and update its status, attribution, and event counter in one transaction. Confirmed and checked-in statuses will count toward capacity. The seed uses only document ID operations and needs no composite indexes.

## Interface foundation

The [Tailwind theme](frontend/src/styles.css) defines the paper, evergreen, and feedback palette, typography, page gutters, and control styles. Use visible labels for inputs, field-specific error text with `aria-describedby`, and explicit text for every ticket or check-in status. A pending action keeps its label visible, disables duplicate submission, and uses `aria-busy`. Empty views explain what data is missing and link to the next available action when there is one. Tables scroll within their own container on narrow screens. Task-blocking confirmations use a labelled native dialog with focus returned to the initiating control.

## Deployment and demo

The Vercel project will use `frontend/` as its root. The Render service will use `backend/`, `npm ci` for installation, and `npm start` as the start command. Set the frontend API origin and backend CORS origins to the deployed HTTPS URLs, and configure the SPA rewrite when deployment configuration is added. There is no deployed URL yet.

For the 3–5 minute walkthrough, use a phone-sized viewport to register for the Cebu meetup, show and retrieve the QR ticket, then show a successful check-in, the duplicate result, and an invalid ticket. After Level 2 is verified, continue with the full event, waitlist entry, and FIFO promotion. Include any verified advanced features in the remaining time.

## Known limitations

Phase 1 includes the frontend foundation, the API health endpoint, Firebase initialization, and demo fixtures. Registration, public event discovery, staff sign-in screens, check-in, and attendee management are Level 1 work. The acceptance checklist records the verification status of each flow.
