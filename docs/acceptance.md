# Assessment acceptance checklist

On November 29, 2026, automated tests exercised the local React and Express application with the live Firebase project. Chrome used a 390 px viewport for attendee workflows, with additional checks at 768 px and 1440 px. Temporary verification records were removed.

- **Level 1** · All 12 manual checks passed in the project owner's prior walkthrough. The Phase 3 API and browser regression passed.
- **Level 2** · All 10 checks passed in the project owner's manual walkthrough, reported November 30, 2026 (Asia/Manila). Live API, Chrome, and desktop Excel automation also passed.
- **Level 3** · Phase 4 local verification was performed November 30, 2026 (Asia/Manila). Four official checks passed through live Firebase HTTP tests. Chrome passed the virtual-camera workflow. Physical-phone scanning, sandbox inbox delivery, and the deployed HTTPS phone test are pending.

## Level 1 · Core

| Check | Result |
| --- | --- |
| Register for Cebu Dev Meetup 2026 at a phone-sized viewport and receive a QR ticket. | Pass. Submitted a real registration in 390 px Chrome and reached the ticket page. |
| Scan the QR using a phone QR reader and confirm it encodes the printed ticket code exactly. | Pass in the project owner's prior manual walkthrough. Phase 3 regression independently decoded the canvas to the issued code with jsQR. |
| Refresh the browser and retrieve the ticket with the ticket code and email. | Pass. Reloaded the ticket and independently retrieved it in a fresh browser context. |
| Try a wrong ticket code and a wrong email. Each attempt returns “Ticket not found” without details. | Pass. Verified both attempts in Chrome and verified the exact error payload through the API. |
| Try the same email twice for one event. The second registration is blocked. | Pass. Used uppercase on the repeat submission and verified the normalized duplicate error. |
| Submit an invalid email and a 10-digit mobile number. Both fields display errors. | Pass. Checked the messages and invalid field attributes in Chrome and field errors over the API. |
| Open the seeded full event. It displays “Full” and disables confirmed registration. | Pass. Checked Cebu Cosplay Social 2026, with three real fixture registrations and disabled Register. |
| Open a staff page directly while signed out. The browser redirects to sign-in. | Pass. Verified redirects from Check-in and Attendees. |
| Check in a valid ticket. The green result says “Checked in” and displays the attendee’s name. | Pass. Verified the rendered label, green background, name, and persisted staff UID. |
| Check in the same ticket again. The yellow result says “Already checked in” and shows the first check-in time. | Pass. Verified the rendered label, yellow background, displayed time, and unchanged Firestore timestamp. |
| Use a made-up code and a genuine code for another event. Both show “Invalid ticket.” | Pass. Tested both in Chrome and over the API. The Phase 3 manual walkthrough confirmed cross-event ticket rejection. |
| Compare registered/capacity and checked-in/registered totals with the event’s registrations. | Pass. Compared both totals against the pre-test Firestore counts plus the new registration and check-in. |

## Level 2 · Intermediate

| Check | Manual walkthrough | Automated evidence |
| --- | --- | --- |
| Create a Draft event and verify it is hidden from attendees. Publish it and verify it appears. | Pass. Publishing was verified with an event that had yet to end. The initial visibility issue came from a past event date. | Chrome and the live API verified draft details privacy and published discovery. |
| Try saving an event with an end time earlier than its start time. The server blocks it. | Pass. | Chrome displayed the server's end-time field error. |
| Try lowering capacity below the active registered count. The server blocks it with a clear message. | Pass. | The live API rejected reducing capacity to one with two occupied seats, including a checked-in attendee. |
| Fill an event, join the waitlist, and see the current waitlist position. | Pass. | Chrome showed positions #1 and #2 with no QR. Lookup verified renumbering after promotion. |
| Check a waitlisted code. The result says “On waitlist — not confirmed.” | Pass. | Door staff saw this result in Chrome. |
| Cancel a confirmed registration. Spots left increases by one and the code returns “Cancelled.” | Pass. | Verified self-cancellation in Chrome and exactly one released seat under simultaneous API retries. |
| Promote the first waitlisted attendee. The confirmed ticket checks in successfully. | Pass. Promotion preserved the original ticket code and made its QR ticket available. | Chrome verified that the QR retained the existing code. The live API blocked an attempt to skip the first entry. |
| Try cancelling a checked-in registration. The server blocks it. | Pass. | Public and organizer cancellation both returned HTTP 409. |
| Undo a check-in, verify the undo is recorded, and check in again successfully. | Pass. Firestore undo history showed the previous check-in timestamp, original staff ID, undo timestamp, and organizer ID. | The Phase 4 regression verified Organizer undo, recheck, and the history fields. Door staff now receive HTTP 403 as required for check-in-only access. |
| Compare dashboard counts with the attendee list and open an attendee export in Microsoft Excel. | Pass. Dashboard statistics matched the exported registration records, and the CSV opened in Excel. | Live counts matched, Chrome downloaded the CSV, and Excel opened it with seven columns, Unicode, and formula-safe text. |

In Excel, use **Data → From Text/CSV** and set **Mobile number** to **Text** to preserve leading zeros. This was verified in desktop Excel automation.

### Additional UI refinements

These checks are separate from the 10 Level 2 acceptance checks. The walkthrough did not report manual results for these refinements.

| Refinement | Automated evidence | Manual verification |
| --- | --- | --- |
| Staff password visibility and keyboard activation | Chrome verified that the password starts hidden and that Enter or Space toggles visibility without submitting. | Pending |
| Favicon | Chrome verified the favicon response. | Pending |
| Refined sign-in and ticket feedback beyond the acceptance checks | Chrome verified required and incorrect credentials and distinct ticket outcomes. | Pending |

## Level 3 · Advanced

| Check | Automated or integration result | Physical-device or external verification |
| --- | --- | --- |
| Scan a QR ticket from another phone’s screen. Verify the result and automatic readiness for the next scan. | Chrome decoded issued QR images from a virtual video stream, cleared the result after about two seconds, suppressed a held code, and accepted the next ticket. Stop, navigation, and sign-out released the track. | Pending. Scan a second phone's screen with the actual phone camera. |
| Register concurrently for the last spot. Exactly one registration is confirmed. | Pass. Two concurrent HTTP requests for a capacity-one Firestore event returned 201 and 409. The database held one confirmed row, one active email reservation, and a seat count of one. The normalized-email race also passed. | Optional manual two-browser reproduction. |
| Submit the same ticket concurrently from two staff sessions. Exactly one result says “Checked in.” | Pass. Organizer and Door tokens produced one success and one repeat with the same original timestamp. Firestore held one counter increment, the winning staff ID, and one check-in audit entry. | Optional manual two-device reproduction. |
| Try sequential and altered ticket codes. Neither validates. | Pass. Live requests denied sequential, same-length modified, nonexistent, and wrong-event codes. The existing protected 24-hex ticket remained retrievable. | — |
| Verify registration and waitlist-promotion emails arrive in the sandbox inbox with QR retrieval instructions. | Message content and post-commit dispatch passed with intentional provider failure and concurrency tests. Registration and promotion each dispatch once, and failure leaves the ticket valid. | Pending. Mailtrap credentials are needed to verify actual inbox delivery. |
| Verify Door staff cannot create or edit events, and an Organizer can. | Pass. Live requests returned 403 for Door create/edit. Organizer create/edit succeeded. Chrome also verified restricted navigation and direct-route denial. | — |
| Open the deployed application on a phone over HTTPS and check in a ticket using the phone camera. | Render and Vercel configurations are prepared. A local build using Vercel settings rejected an HTTP API origin and passed with HTTPS. | Pending deployment approval, live HTTPS URL, and phone check. |

## Additional project checks

| Check | Result |
| --- | --- |
| Submit empty registration fields and a mobile number that does not start with 09. | Pass. Checked empty field errors in Chrome and the 09 prefix via the backend test suite and live API. |
| Attempt protected API requests without a token, with an invalid token, and with a Door staff token on the organizer attendee endpoint. | Pass. Live API returned 401, 401, and 403 respectively. Real Organizer and Door tokens resolved to their stored roles. |
| Attempt check-in outside the event’s Manila calendar day. | Pass. A genuine ticket for a future-day event was denied by the live API. |
| Attempt direct registration against a full, Closed, and Ended event. | Pass. Live API blocked all three. A simultaneous last-seat test confirmed one registration. |
| Reject capacity below one during event management. | Pass. Event input tests and live API verified field errors. |
| Cancel through verified ticket lookup and as staff. Verify a cancelled email can register again. | Pass. Both paths worked. Re-registration issued a new code and retrying the original cancellation left the new seat occupied. |
| Verify the live check-in count refreshes after check-in and undo, and that no-shows appear only after the event starts. | Pass. Chrome observed both counter changes. The live API checked ongoing and future events. |
| Reseed the current Manila date and preserve the existing attendee named in the assessment work. | Pass. The second seed added no duplicate data. Marishka Tuazon's entire registration matched before and after seeding. |
| Deny camera permission and verify manual entry still works. | Pass in Chrome automation with simulated permission denial. The actual browser prompt on a phone is pending. |
| Verify lookup and cancellation quota sharing, per-staff check-in quotas, HTTP 429, and Retry-After. | Pass through the live API with isolated test limits. |
| Verify staff account creation, role changes, status control, and organizer-only audit access. | Pass through the live API and Chrome. Tests used disposable accounts and confirmed status/role enforcement, actor IDs, actions, targets, and Firestore server timestamps. |
| Verify audit records are scoped to successful operations and attendee cancellation identifies an attendee actor. | Pass. Live tests covered all implemented audit actions and checked audit counts after concurrent and repeated requests. |
| Verify existing Firebase data is preserved and client Firestore access is denied. | Pass. The deployed rules source had unconditional deny clauses, a signed-in client received 403, and Marishka Tuazon's registration matched before and after the create-only seed. |
| Run the Phase 4 regression and production build. | Pass. Ten backend tests, two frontend scanner tests, three live Firebase suites, and the production frontend build passed. |
