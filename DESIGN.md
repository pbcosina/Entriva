# Entriva design and UX review

## Audit

| Workflow | What made the original harder to use | Change |
| --- | --- | --- |
| Landing and discovery | The introduction described the transaction without making Cebu the focal point. Equal-weight event cards spread dates, availability, and venues over a grid. | An editorial cover introduces the service. The event index aligns dates, titles, venues, times, and availability for quick comparison. |
| Public registration and lookup | Event context, form instructions, and controls competed at similar scale. Lookup and sign-in used long single-column layouts even on wide screens. | Event facts have their own panel. Lookup and sign-in place instructions beside the form on desktop and ahead of it on mobile. |
| Presenting and saving a ticket | The QR, ticket details, file selection, and account actions read as separate sections with similar priority. | A branded pass groups the QR with the attendee and event. File format, download, lookup, and cancellation sit in a separate action area. |
| Staff navigation | The public and staff navigation bars wrapped into multiple rows on narrow screens and delayed access to the task. | The desktop workspace uses a dedicated rail. The mobile disclosure shows the current tool and expands to the authorized routes. |
| Event editing | Descriptive fields, schedule, capacity, and status shared one continuous form. | Event details, schedule, and registration have named groups. The schedule identifies Cebu time, and returned validation focuses the first affected field. |
| Operational lists | Manage Events and Attendees required horizontal scrolling on phones. Dashboard metric cards repeated their framing without helping comparison. | Tables switch to labeled rows based on the available content width. Manage Events exposes page selection in either layout. Dashboard metrics have an aligned list, and Audit Log retains its filters and named columns. |
| Check-in and account management | Scanning and manual entry blended into one form. Account creation and the waitlist occupied space even during routine review. | Check-in separates the event, scanner, and manual entry while retaining the same submission logic. Account creation and the waitlist use labeled disclosures. |

## Direction contract

The cover reads like a Cebu event publication. It pairs an oversized headline on Porcelain with a framed, dark photograph. The primary action sits beneath the copy on desktop and appears before the photograph on mobile. A full-width Wine Plum section guides visitors from signup to arrival.

The staff workspace shares the type, rules, and palette with the cover. Charcoal Blue carries navigation, with compact controls and restrained table surfaces for repeated tasks. Layout changes at the point where the content needs space, including when the rail reduces table width.

## Design system

| Token | Role |
| --- | --- |
| `#080705` Black | Headlines, body text, QR contrast |
| `#40434E` Charcoal Blue | Staff rail, secondary text |
| `#702632` Wine Plum | Primary actions, wordmark, ticket header, landing guide |
| `#912F40` Burnt Rose | Keyboard focus and accent |
| `#FFFFFA` Porcelain | Page surfaces and text in dark sections |

Bricolage Grotesque carries display typography. Geist handles body copy, forms, and data. Both are self-hosted with their SIL Open Font License notices in `frontend/public/fonts`. Georgia italic is used for the cover’s location. Semantic green, amber, and red distinguish operational states.

Date, time, select, and searchable event controls share React Aria semantics and Entriva styling. Event scheduling displays Cebu time and a 12-hour clock. Popovers use the same focus, hover, and selected-state colors as the surrounding fields. Tables retain header and row semantics at narrow widths. Existing dialog, toast, pagination, and status behavior is shared across the app.

Against Porcelain, Black measures 20.08:1, Charcoal Blue 9.83:1, Wine Plum 10.40:1, and Burnt Rose 7.80:1. These measurements cover the core palette pairs. The browser review also covered focus, reduced motion, table semantics, and responsive reflow.

## Media and motion

The built-in image generation tool produced the illustrative cover photograph at `frontend/public/cebu-gathering.jpg`. It depicts a fictional arts gathering.

> Use case: photorealistic-natural. Asset: right-hand cover photograph for Entriva, a Cebu community events platform with an independent cultural magazine aesthetic. A candid nighttime photograph of a small Filipino arts gathering in a mid-century concrete Cebu venue, viewed from the rear past silhouetted shoulders toward an intimate speaking area. Strong overhead round lamps; dark architectural beams; a diagonal stair rail or angular ceiling structure creates compositional tension. Deliberate near-monochrome charcoal / wine-plum duotone, porcelain highlights, deep blacks, subtle silver gelatin grain. Understated, real human scale, believable people and documentary framing. Wide 4:3 crop safe for a 1.2:1 frame, no typography, logos, text, watermarks or borders. No stage lasers or neon.

The cover adapts [React Bits Fade Content](https://reactbits.dev/animations/fade-content)'s develop effect to native Web Animations. Only the cover photograph animates, and reduced-motion preferences skip the effect.

## Final review

Reviewed the public cover, event index, detail, registration, ticket pass, sign-in, staff navigation, event management, editor, attendees, accounts, check-in, and audit screens against the same local fixtures. The Chrome pass checked widths from 320px to 1280px, keyboard status tabs, reduced motion, mobile page selection, and the audit table's accessibility tree.

Local functional checks covered registration, waitlist signup and promotion, ticket lookup and cancellation, copying and both download formats, simulated camera scanning, check-in cooldown recovery, staff account updates, event editing and status changes, pagination, and organizer and door-staff access. The 19 automated tests and production builds passed. Live Firebase Level 1–3 and physical-device verification remain pending.
