# PawLink acceptance audit

Audit date: 18 November 2026. Each item from the plan's acceptance tests and key
requirements is rated by the evidence actually gathered, not by whether code
exists for it.

**Ratings**
- **Verified** — exercised on a native device and covered by tests.
- **Tested** — covered by database or unit tests; not run end to end on a device.
- **Partial** — part verified; the rest is listed.
- **Owner action** — blocked on something only the owner can do (credentials, consent, a hosted change).

Evidence keys: *DB n* = database test number n in `tests/database.test.ts` (in file order); *S1–S6* = sections in `docs/adoption-journey-progress.md`.

## Acceptance tests

| # | Scenario | Rating | Evidence and gaps |
|---|---|---|---|
| 1 | A new account and a new guest both complete onboarding and reach the same adopter features | Partial | Guest: onboarded on the test simulator (`tests/native/guest-profile-start.yaml`) and used every adopter feature in S4–S5. New email account: email confirmation needs the owner's inbox (see `docs/account-verification-checklist.md`). |
| 2 | Closing the app midway resumes the correct onboarding step | Verified | `tests/native/guest-profile-resume.yaml`; DB 54. |
| 3 | A guest submits an application, receives a shelter reply, and keeps both after restarting | Verified | Live, two devices: the guest applied for a Happy Tails pet, staff started review and asked a question in the same shelter conversation, the guest replied, and after a restart the application (under review) and the whole conversation were still there (S6 follow-up). DB 55. |
| 4 | Linking guest access to an account preserves records | Partial | DB 18–22 (merge keeps records, reservations, adoptions and drafts; no privilege transfer). Native screens verified up to credential entry (S3); the round trip needs the owner's email/Google steps. |
| 5 | Olive's inquiry reaches her owning shelter; another shelter cannot read or reply | Tested + device routing | DB 39, 40, 44, 36. On device, the guest's inquiry reached only Happy Tails' inbox (S4). Live data has one shelter, so cross-shelter denial was tested in the database only. |
| 6 | Two different customers messaging the same shelter stay separate | Tested | DB 40, 43. One live customer was used on device. |
| 7 | Staff and adopter devices exchange real messages, including retry after connection loss | Partial | Two devices: text, photo, Sent/Read, restart (S4). Retry: same-key resend returns the original message on the deployed function and in DB 42. A device-level offline run was skipped at the owner's choice. |
| 8 | Staff membership revocation removes access to that shelter's private records | Verified | Device: the inbox and conversation were refused, then returned when the role was restored (S4). DB 31, 45. |
| 9 | Two competing approvals produce exactly one reservation | Tested | DB 71, 72, 74. |
| 10 | Appointment confirmation, cancellation, handover and follow-ups update the correct journey | Verified (demo) | Device in the Project demo: interview, replaced proposal, handover, 7-day check-in and response (S5). DB 23–30. |
| 11 | Rescue reports reach the chosen shelter; accepted volunteers get only authorized details | Verified (demo) | Device in the Project demo: location hidden until accepted and again after completion (S5). DB 8, 12–14. |
| 12 | Demo role changes never affect live permissions or records | Verified | `tests/native/project-demo.yaml`; leaving the demo restored the live account each time (S2, S5, S6). |
| 13 | Database tests, TypeScript, native bundles and two-device checks pass | Verified | 150 tests and TypeScript pass; iOS and Android bundles export; two-device checks in S4. |

## Key requirements

| Requirement | Rating | Notes |
|---|---|---|
| Pet page: location, availability, temperament, care, public health summary, adoption process | Verified | Location and adoption process seen on device with live data. Health summary: migration `20261118023210` applied by the owner; live functions, grants and validation confirmed (rolled-back check: values returned, future date rejected, no private notes); seen on device in the Project demo. Live pets show it once staff record health facts. |
| Private medical notes never public | Tested | DB 88 checks the public catalogue never contains them. |
| One conversation per user and shelter, with context cards, staff names, read receipts, pagination, report and pause | Tested; core seen on device | DB 35–47; context card and staff label seen on device (S4–S5). |
| Notifications open their exact record | Verified for applications and messages | On device: staff tapped the new-application notification and the guest tapped the review update and the new-message notification; each opened its exact record. Rescue, assignment and volunteer targets use the same routing and are tested, but were not tapped on a device. |
| Email only to verified addresses | Verified in data; Owner action to run | Queueing only for confirmed addresses (DB 75–77); a rolled-back claim on live data returned only verified recipients; claiming now re-checks verification on the live database (DB 90). Nothing runs the worker yet — see `docs/email-delivery-checklist.md`. |
| Shelter workspace scoped to the active shelter; staff join by invitation only | Verified | S1; DB 84–87. A live invitation round trip needs a second confirmed account. |
| Guests may apply to volunteer; shelter approval controls assignments | Verified (demo) | S5 on device; DB 15–17. |
| Preferences guide discovery, never eligibility | Tested | DB 1; suggestions explain matches and do not filter the catalogue. |
| Native push notifications | Deferred | Deferred by the plan; in-app records are the source of truth. |
| Google sign-in "only when configured" | Owner action | Expo Go's return address must be added to the Supabase redirect list (`docs/account-verification-checklist.md`). |

## Owner actions, in priority order

1. Follow `docs/email-delivery-checklist.md` to start email delivery, deciding first what happens to the queued messages from September to November.
2. Complete `docs/account-verification-checklist.md` (new-account email confirmation, Google redirect, merge round trip).
3. Turn on Auth › leaked password protection (flagged by the Supabase security advisor).
4. Optionally run the offline retry on a device by turning the Mac's Wi-Fi off for one send.

## Test data to clean up later

Recorded in `/private/tmp/pawlink-native-fixture.json`: the test guest, its Happy Tails conversation, and its application for the test listing "aef" (under review). The second simulator used for staff checks has been deleted. Sample-only records live on the test simulator's device storage.
