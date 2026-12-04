# Entriva

Entriva is an event registration and QR check-in application for free events in Cebu. It was built for the CubeTech Innovations Web Development Internship Assessment. Attendees can register and retrieve tickets, organizers can manage events and attendance, and door staff can validate tickets at the venue.

## Live Application

Open [Entriva on Vercel](https://useentriva.vercel.app/). Vercel serves the frontend and the project uses a Render API. The first request after the free-tier API has been idle may take longer while the service starts. [Render free-tier documentation](https://render.com/docs/free)

## Features

| Assessment level | Implemented features |
| --- | --- |
| Level 1 | Public event discovery, account-free registration with input validation and duplicate prevention, QR tickets, ticket retrieval by code and email, staff sign-in, manual check-in, repeat-scan feedback, and attendee totals. |
| Level 2 | Draft, publish, and close events, validate event dates and capacity, join a waitlist with a queue position, cancel registrations, promote the first waiting attendee, view attendance dashboards, export attendee CSV files, and undo check-ins with history. |
| Level 3 | Browser camera scanning, transactional last-seat registration and duplicate check-in handling, securely generated ticket codes, rate limits, Mailtrap Sandbox notifications for confirmed registrations and promotions, Organizer and Door staff permissions, staff account management, audit logs, and Vercel and Render deployment configuration. |

Attendees can also download eligible QR tickets. Staff views support search, pagination, and date and time filtering where applicable.

## Technology Stack

| Area | Technology |
| --- | --- |
| Frontend | React, Vite, Tailwind CSS, React Router, and React Aria Components |
| Backend | Node.js, Express, and `express-rate-limit` |
| Database | Cloud Firestore via the Firebase Admin SDK |
| Authentication | Firebase Authentication with Email/Password. Staff enter usernames, and the API checks Firebase ID tokens against active Firestore staff profiles. |
| QR tickets | `qrcode.react` for generation, jsQR and the browser camera API for scanning |
| Email | Mailtrap Email Sandbox HTTP API |
| Deployment | Vercel for the frontend and Render for the API |

## Prerequisites

- Git and Node.js 22.12 or newer with npm.
- A Google account and permission to create a Firebase project, register a web app, enable Authentication, create Cloud Firestore, and provision a Firebase Admin service account credential.
- A browser. Use two camera-capable phones for the physical scan and deployed phone checks, and Microsoft Excel for the CSV acceptance check.
- A Mailtrap account, sandbox inbox, and API token for the email delivery check.

## Installation and Setup

Run the commands from the repository root after cloning. The file-copy commands below use PowerShell. On macOS or Linux, use `cp` for the same source and destination paths.

### 1. Clone the repository and install dependencies

```sh
git clone https://github.com/pbcosina/Entriva.git
cd Entriva
npm --prefix backend ci
npm --prefix frontend ci
```

If PowerShell blocks the npm wrapper, use `npm.cmd` in place of `npm`.

### 2. Configure a separate Firebase project

1. Create a Firebase project for local review. In **Project settings → General**, register a **Web** app and copy its Firebase configuration. [Firebase web setup](https://firebase.google.com/docs/web/setup)
2. Under **Authentication → Sign-in method**, enable **Email/Password**. Add the frontend hostname in **Authentication → Settings → Authorized domains** if your Firebase configuration requires it. [Firebase password authentication](https://firebase.google.com/docs/auth/web/password-auth)
3. Create the default Cloud Firestore database in Standard edition (Native mode). Choose **Production mode** and keep the default deny-all client rules. The Express API uses the Admin SDK for database access. [Firestore setup](https://firebase.google.com/docs/firestore/quickstart)
4. Under **Project settings → Service accounts**, generate a Firebase Admin key for this project. Store it as `backend/credentials/firebase-adminsdk.local.json`, or use an absolute path to a secure location. The credentials directory is ignored by Git. [Firebase Admin setup](https://firebase.google.com/docs/admin/setup)

### 3. Configure local environment files

```powershell
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env.local
```

Fill in the required values below using the same Firebase project for both apps. Create `backend/.env.seed` for the seed settings. Set both staff passwords to distinct values you generate locally, each 16–72 bytes long.

### 4. Initialize Firestore and staff accounts

Run these commands only against your separate review project. The connectivity check creates and then removes a temporary Firestore probe. The seed creates Firebase Auth accounts and matching Firestore profiles for `organizer` and `door`, plus the fixtures below. Rerunning the seed for the same Manila date preserves its existing events, registrations, and staff passwords.

```sh
npm --prefix backend run check:firebase
npm --prefix backend run seed
```

| Seeded event | Starting state |
| --- | --- |
| Cebu Dev Meetup 2026 | Published with 30 available seats. Use this event for registration and ticket retrieval. |
| Cebu Cosplay Social 2026 | Published with all three seats occupied. Use this event to verify the **Full** state and disabled **Register** button. |
| Cebu Check-in Practice | Published with two confirmed attendees and three waitlisted attendees. Use this event to practice cancellation, promotion, and check-in. |

The seed defaults to the current date in Asia/Manila. Set `SEED_EVENT_DATE` before seeding if you need a specific date. Upcoming public events disappear after they end, and check-in works only on the event's Manila calendar date. For the last-seat check, use **Manage events** to publish a separate capacity-one event.

### 5. Start both apps

Run each command in its own terminal from the repository root.

```sh
npm --prefix backend run dev
npm --prefix frontend run dev
```

Open [Entriva locally](http://localhost:5173/) and verify that [API health](http://localhost:5000/api/health) returns `{"status":"ok"}`. For a phone on the same network, you can run Vite with `npm --prefix frontend run dev -- --host` and open its Network URL. Use HTTPS on the phone for camera access. Desktop localhost can access a camera in a supported browser.

## Environment Variables

Start with the [backend template](backend/.env.example) and [frontend template](frontend/.env.example). Values shown below are examples. Keep credentials in ignored local files or protected hosting settings.

| File | Variable | Value or purpose |
| --- | --- | --- |
| `backend/.env` | `FIREBASE_PROJECT_ID` | Required. Use the ID of your review project. Example `your-firebase-project-id`. |
| `backend/.env` | `GOOGLE_APPLICATION_CREDENTIALS` | Path to the Firebase Admin JSON key. Example `credentials/firebase-adminsdk.local.json`. Relative paths resolve from `backend/`. |
| `backend/.env` or hosting settings | `FIREBASE_SERVICE_ACCOUNT_JSON` | Protected JSON alternative to the credential file. Supply one credential source. |
| `backend/.env` | `PORT`, `NODE_ENV`, `FRONTEND_URL` | Local defaults are port `5000` and origin `http://localhost:5173`. Leave `NODE_ENV` unset for local setup. Production requires explicit HTTPS frontend origins. |
| `backend/.env` | `TRUST_PROXY_HOPS`, `TICKET_LOOKUP_WINDOW_MS`, `TICKET_LOOKUP_LIMIT`, `CHECK_IN_WINDOW_MS`, `CHECK_IN_LIMIT` | Optional proxy and rate-limit settings. Leave blank to use the application defaults. |
| `backend/.env` | `MAILTRAP_API_TOKEN`, `MAILTRAP_INBOX_ID`, `MAILTRAP_FROM_EMAIL` | Set the token and numeric inbox ID together for sandbox delivery. The optional sender defaults to `tickets@entriva.example`. |
| `backend/.env.seed` | `SEED_ORGANIZER_PASSWORD`, `SEED_DOOR_PASSWORD` | Required for the seed and live verification scripts. Set your own local passwords. |
| `backend/.env.seed` | `SEED_EVENT_DATE` | Optional Manila date in `YYYY-MM-DD` format. Defaults to today. |
| `frontend/.env.local` | `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID` | Copy the public web app's `apiKey`, `authDomain`, `projectId`, and `appId`. These are required for staff sign-in and the Vercel build. |
| `frontend/.env.local` | `VITE_API_URL`, `ENTRIVA_DEV_API_TARGET` | Leave `VITE_API_URL` blank for the local Vite proxy. Set it to the API HTTPS origin on Vercel. Override the proxy target only if the local API moves from `http://127.0.0.1:5000`. |
| `frontend/.env.local` | `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID` | Optional template fields. Entriva does not use Firebase Storage or Cloud Messaging. |

For the email check, restart the backend after configuring Mailtrap. Confirm a registration and promote a waitlisted attendee in the review project. Open the sandbox inbox and check both messages and their ticket links. The first configured `FRONTEND_URL` origin is used in the links. [Mailtrap Email Sandbox](https://docs.mailtrap.io/email-sandbox/overview)

## Demo Access

| Role | How to evaluate |
| --- | --- |
| Public attendee | Open **Events** and register without an account. Keep the ticket code and the registration email for **Find my ticket**. |
| Organizer | Open **Staff sign-in** at `/staff/sign-in`. On a local seeded project, use `organizer` and the password you set. Evaluate event management, attendees, dashboard, CSV exports, cancellation, promotion, undo, staff accounts, and audit logs. |
| Door staff | Use `door` and the password you set locally. Select an event in **Check-in** and use the camera or manual entry. Use a separate browser profile to compare staff permissions. |

For the hosted assessment, the project owner can provide dedicated evaluator credentials privately. An organizer can create additional local reviewer accounts through **Staff accounts**.

## Data Model and Concurrency

| Firestore records | Purpose |
| --- | --- |
| `events` and event subcollections `active_emails` and `waitlist` | Store event schedules, status and counters, reserve active registration emails, and order the waitlist by sequence. |
| `registrations` and registration subcollection `undo_history` | Store tickets, attendee details, status, check-in metadata, and undo history. |
| `staff_users` and `audit_logs` | Store roles and access status keyed to Firebase Auth users, and record actions with actors, targets, and timestamps. |

Firestore transactions update seat counts, email reservations, and registrations together. Concurrent requests for the last seat retry against the updated event count. Check-in also runs in a transaction, so a concurrent repeat returns the original check-in timestamp without incrementing the counter again. Email dispatch follows the transaction commit.

## Level Reached

**Level 2 is the highest verified level.** The recorded walkthroughs support all 12 Level 1 and all 10 Level 2 checks. Level 3 features are implemented, with 2 of 7 official checks supported by recorded evidence and 5 pending verification.

## Acceptance Checklist

The rows below use the official assessment wording. Results reflect the recorded walkthroughs and integration evidence in [acceptance.md](docs/acceptance.md). Pending checks need a matching observation before a Pass or Fail can be recorded.

### Level 1

| No. | Acceptance Criterion | Result |
| --- | --- | --- |
| 1 | Register for Cebu Dev Meetup 2026 on a phone-sized screen and see a ticket with a QR code. | Pass |
| 2 | Scan the QR with any phone QR app: it shows the same ticket code. | Pass |
| 3 | Refresh the browser, then find the ticket again with ticket code + email. | Pass |
| 4 | A wrong ticket code or wrong email shows "Ticket not found" and no details. | Pass |
| 5 | Register the same email twice for one event: the second attempt is blocked. | Pass |
| 6 | Submit the form with a bad email and a 10-digit mobile number: both show errors. | Pass |
| 7 | Open the seeded full event: it shows "Full" and the Register button is disabled. | Pass |
| 8 | Open a staff page while signed out: you are sent to the sign-in page. | Pass |
| 9 | Check in a valid ticket: green "Checked in" with the name. | Pass |
| 10 | Check in the same ticket again: yellow "Already checked in" with the first time. | Pass |
| 11 | Enter a made-up code, and a real code from a different event: both show "Invalid ticket". | Pass |
| 12 | The attendee list shows correct registered and checked-in totals. | Pass |

### Level 2

| No. | Acceptance Criterion | Result |
| --- | --- | --- |
| 1 | Create a Draft event: attendees cannot see it. Publish it: it appears. | Pass |
| 2 | Try to save an event whose end time is before its start time: blocked. | Pass |
| 3 | Try to lower capacity below the number registered: blocked with a message. | Pass |
| 4 | Fill an event, then join the waitlist and see your position. | Pass |
| 5 | Scan a waitlisted ticket: "On waitlist — not confirmed". | Pass |
| 6 | Cancel one confirmed registration: spots left goes up by 1; scanning it shows "Cancelled". | Pass |
| 7 | Promote the first waitlisted person: they now check in successfully. | Pass |
| 8 | Try to cancel a checked-in registration: blocked. | Pass |
| 9 | Undo a check-in: the ticket can be checked in again, and the undo is recorded. | Pass |
| 10 | Dashboard counts match the attendee list. CSV export opens correctly in Excel. | Pass |

### Level 3

| No. | Acceptance Criterion | Result |
| --- | --- | --- |
| 1 | Scan a ticket from another phone's screen with the camera: correct result, then ready for the next scan. | Pending verification |
| 2 | Two browsers register for the last spot at the same moment: only one gets it. | Pending verification |
| 3 | Two devices check in the same ticket at the same moment: only one says "Checked in". | Pending verification |
| 4 | Guess a sequential or edited ticket code: never valid. | Pass |
| 5 | Registration and waitlist-promotion emails arrive in the sandbox inbox with the QR or ticket link. | Pending verification |
| 6 | Door staff cannot create or edit events; Organizer can. | Pass |
| 7 | The deployed link works on a phone over HTTPS, including the camera. | Pending verification |

| Level | Pass | Fail | Pending verification |
| --- | --- | --- | --- |
| Level 1 | 12 | 0 | 0 |
| Level 2 | 10 | 0 | 0 |
| Level 3 | 2 | 0 | 5 |
| **Total** | **24** | **0** | **5** |

The evidence file records successful concurrent HTTP tests for Level 3 checks 2 and 3, and a virtual camera test for check 1. The official checks specify two browsers, two devices, and a physical phone camera. Those steps, actual sandbox inbox delivery, and the hosted HTTPS phone camera flow remain pending.

## Repository Verification

The local automated suites and frontend build use the following commands.

```sh
npm --prefix backend test
npm --prefix frontend test
npm --prefix frontend run build
```

The optional Level 1 and Level 2 live Firebase suites use both installed workspaces, the local Firebase web configuration, and the seeded staff accounts. Run them only against a disposable review project since they write temporary records.

```sh
npm --prefix backend run test:live
npm --prefix backend run test:level2
```

The current Level 3 live verifier expects a legacy registration that the public seed does not provide. A self-contained legacy fixture is pending repository review.

See [Render configuration](render.yaml) and [Vercel configuration](frontend/vercel.json) for the deployment settings.

## Known Limitations

- Render's free-tier API can take longer to respond after idle periods. [Render free-tier documentation](https://render.com/docs/free)
- Mailtrap captures notifications in the configured sandbox inbox. Attendees retrieve tickets in Entriva using the ticket code and registration email. [Mailtrap Email Sandbox](https://docs.mailtrap.io/email-sandbox/overview)
- Camera access on a phone requires HTTPS and browser permission. Staff can enter the ticket code manually.
- In-memory rate limits reset when the API process restarts.
- To preserve leading zeros in a mobile number, use **Data → From Text/CSV** in Excel and import the mobile number column as **Text**.
