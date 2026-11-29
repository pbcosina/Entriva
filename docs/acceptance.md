# Assessment acceptance checklist

Level 1 implementation is complete. On November 29, 2026, tests exercised the local React and Express application with the live Firebase project. Chrome used a 390 px viewport for attendee registration and ticket display, with additional layout checks at 768 px and 1440 px. Temporary verification records were removed.

**Level 1 result · 11 of 12 official checks passed.** An independent software decoder confirmed the QR payload. The official scan with a physical phone app is **Not yet tested**. Levels 2 and 3 are pending.

## Level 1 · Core

| Check | Result |
| --- | --- |
| Register for Cebu Dev Meetup 2026 at a phone-sized viewport and receive a QR ticket. | Pass. Submitted a real registration in 390 px Chrome and reached the ticket page. |
| Scan the QR using a phone QR reader and confirm it encodes the printed ticket code exactly. | Not yet tested on a physical phone. The rendered canvas decoded to the exact issued code with jsQR. |
| Refresh the browser and retrieve the ticket with the ticket code and email. | Pass. Reloaded the ticket and independently retrieved it in a fresh browser context. |
| Try a wrong ticket code and a wrong email. Each attempt returns “Ticket not found” without details. | Pass. Verified both attempts in Chrome and verified the exact error payload through the API. |
| Try the same email twice for one event. The second registration is blocked. | Pass. Used uppercase on the repeat submission and verified the normalized duplicate error. |
| Submit an invalid email and a 10-digit mobile number. Both fields display errors. | Pass. Checked the messages and invalid field attributes in Chrome and field errors over the API. |
| Open the seeded full event. It displays “Full” and disables confirmed registration. | Pass. Checked Cebu Cosplay Social 2026, with three real fixture registrations and disabled Register. |
| Open a staff page directly while signed out. The browser redirects to sign-in. | Pass. Verified redirects from Check-in and Attendees. |
| Check in a valid ticket. The green result says “Checked in” and displays the attendee’s name. | Pass. Verified the rendered label, green background, name, and persisted staff UID. |
| Check in the same ticket again. The yellow result says “Already checked in” and shows the first check-in time. | Pass. Verified the rendered label, yellow background, displayed time, and unchanged Firestore timestamp. |
| Use a made-up code and a genuine code for another event. Both show “Invalid ticket.” | Pass. Tested both in Chrome and over the API. |
| Compare registered/capacity and checked-in/registered totals with the event’s registrations. | Pass. Compared both totals against the pre-test Firestore counts plus the new registration and check-in. |

## Level 2 · Intermediate

| Check | Result |
| --- | --- |
| Create a Draft event and verify it is hidden from attendees. Publish it and verify it appears. | Not yet tested |
| Try saving an event with an end time earlier than its start time. The server blocks it. | Not yet tested |
| Try lowering capacity below the active registered count. The server blocks it with a clear message. | Not yet tested |
| Fill an event, join the waitlist, and see the current waitlist position. | Not yet tested |
| Check a waitlisted code. The result says “On waitlist — not confirmed.” | Not yet tested |
| Cancel a confirmed registration. Spots left increases by one and the code returns “Cancelled.” | Not yet tested |
| Promote the first waitlisted attendee. The new confirmed ticket checks in successfully. | Not yet tested |
| Try cancelling a checked-in registration. The server blocks it. | Not yet tested |
| Undo a check-in, verify the undo is recorded, and check in again successfully. | Not yet tested |
| Compare dashboard counts with the attendee list and open an attendee export in Microsoft Excel. | Not yet tested |

## Level 3 · Advanced

| Check | Result |
| --- | --- |
| Scan a QR ticket from another phone’s screen. Verify the result and automatic readiness for the next scan. | Not yet tested |
| Register concurrently for the last spot from two browsers. Exactly one registration is confirmed. | Not yet tested |
| Submit the same ticket concurrently from two staff devices. Exactly one result says “Checked in.” | Not yet tested |
| Try sequential and altered ticket codes. Neither validates. | Not yet tested |
| Verify registration and waitlist-promotion emails arrive in the sandbox inbox with the QR or a ticket link. | Not yet tested |
| Verify Door staff cannot create or edit events, and an Organizer can. | Not yet tested |
| Open the deployed application on a phone over HTTPS and check in a ticket using the phone camera. | Not yet tested |

## Additional project checks

| Check | Result |
| --- | --- |
| Submit empty registration fields and a mobile number that does not start with 09. | Pass. Checked empty field errors in Chrome and the 09 prefix via the backend test suite and live API. |
| Attempt protected API requests without a token, with an invalid token, and with a Door staff token on the organizer attendee endpoint. | Pass. Live API returned 401, 401, and 403 respectively. Real Organizer and Door tokens resolved to their stored roles. |
| Attempt check-in outside the event’s Manila calendar day. | Pass. A genuine ticket for a future-day event was denied by the live API. |
| Attempt direct registration against a full, Closed, and Ended event. | Pass. Live API blocked all three. A simultaneous last-seat test confirmed one registration. |
| Reject capacity below one during event management. | Not yet tested. Level 2. |
| Cancel through verified ticket lookup and as staff. Verify a cancelled email can register again. | Not yet tested |
| Verify the live check-in count refreshes after check-in and undo, and that no-shows appear only after the event starts. | Not yet tested |
| Deny camera permission and verify manual entry still works. | Not yet tested |
| Verify rates are limited on ticket lookup and check-in. | Not yet tested |
| Attempt an administrative request with a Door staff token. Verify backend denial and inspect Organizer audit entries. | Not yet tested |
