# Assessment acceptance checklist

The assessment requires all checks in the current level to pass before work on the next level begins. Phase 1 infrastructure checks are reported separately. Use **Pass** for a verified check, **Fail** for a check that was run and did not meet its expected result, and **Not yet tested** for a check that has not run. Record the test environment and supporting evidence with each result.

## Level 1 · Core

| Check | Result |
| --- | --- |
| Register for Cebu Dev Meetup 2026 at a phone-sized viewport and receive a QR ticket. | Not yet tested |
| Scan the QR using a phone QR reader and confirm it encodes the printed ticket code exactly. | Not yet tested |
| Refresh the browser and retrieve the ticket with the ticket code and email. | Not yet tested |
| Try a wrong ticket code and a wrong email. Each attempt returns “Ticket not found” without details. | Not yet tested |
| Try the same email twice for one event. The second registration is blocked. | Not yet tested |
| Submit an invalid email and a 10-digit mobile number. Both fields display errors. | Not yet tested |
| Open the seeded full event. It displays “Full” and disables confirmed registration. | Not yet tested |
| Open a staff page directly while signed out. The browser redirects to sign-in. | Not yet tested |
| Check in a valid ticket. The green result says “Checked in” and displays the attendee’s name. | Not yet tested |
| Check in the same ticket again. The yellow result says “Already checked in” and shows the first check-in time. | Not yet tested |
| Use a made-up code and a genuine code for another event. Both show “Invalid ticket.” | Not yet tested |
| Compare registered/capacity and checked-in/registered totals with the event’s registrations. | Not yet tested |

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
| Submit empty registration fields and a mobile number that does not start with 09. Verify field errors in the browser and API. | Not yet tested |
| Attempt a protected API request unauthenticated. Verify it is denied. | Not yet tested |
| Attempt check-in before or after the event’s Manila calendar day. Verify it is denied. | Not yet tested |
| Confirm a Closed event is hidden publicly and declines new registrations, and that capacity below one is rejected. | Not yet tested |
| Cancel through verified ticket lookup and as staff. Verify a cancelled email can register again. | Not yet tested |
| Verify the live check-in count refreshes after check-in and undo, and that no-shows appear only after the event starts. | Not yet tested |
| Deny camera permission and verify manual entry still works. | Not yet tested |
| Verify rates are limited on ticket lookup and check-in. | Not yet tested |
| Attempt an administrative request with a Door staff token. Verify backend denial and inspect Organizer audit entries. | Not yet tested |
