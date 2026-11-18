# Complete adoption journey implementation

Source of requirements: the user-approved “PawLink: A Complete Shelter Adoption Journey” plan attached on November 17, 2026. The entire plan remains the completion target.

Delivery preference: commit each completed section after its checks pass. The foundation is committed as `33d55e6` and the adoption workflow as `455e52f`; subsequent sections receive separate commits. The full goal remains active until all acceptance scenarios are verified.

## Foundation in progress

- Live data is the default; use a new preference version so old saved demo defaults do not enable sample records silently.
- Real identity includes shelter memberships and anonymous-user status.
- Displayed live roles derive only from the active shelter's memberships.
- Demo role selection changes the sample workspace projection, not real identity.
- Supabase anonymous sign-in is connected to a welcome screen with Create account, Continue as guest, and Log in.
- Five-step personal onboarding persists drafts through owner-only RPCs, collects name/age/city/preferences/optional home information and versioned consent, and resumes at the saved step.
- App entry routes incomplete profiles into setup; Profile exposes editing. Google sign-in is shown only when the provider is enabled.
- New incremental migrations add adopter profiles and shelter ownership policies/command guards. Existing state machines and locking are preserved behind checked entry points.
- Guest/unverified identities with complete profiles may apply; the application retains a snapshot of profile information at submission.
- Shelter membership selection appears in Settings. Cross-shelter review, edit, customer-directory, membership-grant and media-authorization regression tests run locally.
- Unit checks cover role isolation and restoring real roles on leaving demo.

Local checks: 98 tests pass and TypeScript passes. Current iOS and Android exports pass, including recovery login, appointment, handover, and aftercare screens. Simulator inspection confirms the welcome tour and signed-in recovery page render; complete native journeys still need interaction checks.

## Hosted foundations and messaging

- The local Supabase CLI has access to the correct linked PawLink project (`ibomiptdfnoaccbwptfk`); the connected MCP account's unrelated project list is not a deployment blocker.
- Recovered the exact hosted rescue-photo, Cloudinary-media, and account-settings migration definitions under their actual versions. Removed the conflicting local account-settings version; deployed historical migrations were not changed on the server.
- Applied the four incremental multi-shelter, adopter-profile, shelter-ownership, and shelter-conversation migrations after a successful history dry run.
- Enabled anonymous sign-ins and manual identity linking with a targeted Management API patch. Added `pawlink://auth/callback` without removing existing redirects or changing Google/email verification settings.
- Added a shelter ownership guard to the Cloudinary attachment RPC as well as the Storage upload path; regression tests cover service-only calls and cross-shelter denial.
- Persistent conversation RPCs, customer/shelter inboxes, named staff replies, pet/application/report context, read positions, idempotent sends, moderation, and protected attachment registration are implemented.
- Deployed only the new `upload-chat-media` Edge Function. It checks actual session ownership, sanitizes JPEG/PNG photos, and stores them privately. Hosted upload runtime and device photo selection still require testing.
- Chat UI includes thread history, pagination, retries, read indicators, photos, and shelter assignment/moderation controls. A failed upload retains the selected photo rather than allowing a text-only retry to omit it.
- Sample onboarding profiles now persist on device instead of being held only in memory.
- Hosted security advisors returned no errors after deployment.
- The opt-in `npm run test:live-messaging` test creates isolated temporary shelters and real anonymous sessions, then removes them. The first run caught missing Realtime event delivery. The passing diagnostic run explicitly set the current session's Realtime token before subscribing; that setup is now mirrored in the mobile hook.
- The final hosted integration run passed: guest draft resumption across clients, completed profiles, shelter inbox routing, customer isolation, cross-shelter denial, idempotent sends, actual staff replies delivered through Realtime, persistent read receipts, and immediate membership-revocation enforcement. Temporary fixtures were removed.
- The CLI's temporary database connection intermittently failed during a rerun. The test supports an in-memory `SUPABASE_ACCESS_TOKEN` to use the documented Management API for fixture queries; this path completed successfully. No credentials are written to test files or output.
- These are separate authenticated API/WebSocket clients, not yet a two-native-device demonstration. Photos, actual connection-loss retry, permanent-account verification, and complete adoption workflows still require verification.

## Saved pets and application drafts in progress

- The distinct-shelter-identity migration is deployed: the original shelter now displays Happy Tails Rescue. Sample records and share text now attribute each pet to its actual shelter. PawLink remains the platform name.
- The saved-pets/application-drafts migration is deployed. Saved pets use owner-only access and retain a public snapshot when a listing leaves public search. Drafts accept partial answers, derive shelter ownership on the server, and retain a stable submission key. Successful submission clears the draft without changing existing application locking or profile snapshot logic.
- Three added database tests cover private saved records, archived pet identity, private draft resumption, repeated submission, and rejected arbitrary draft fields. All 77 tests and TypeScript pass with the latest draft-list UI integration; both native exports also pass.
- Saved-pet controls and a Saved pets screen are connected to Profile, with separate durable demo data.
- Application forms now load saved answers, prefill profile/home/contact fields, save partial drafts automatically or explicitly, and route completed submissions to My Journey. My Journey lists resumable drafts and allows discarding them. Native rendering and hosted draft submission still need integration verification.
- Guest profiles are labelled and logout/device-reset confirmations explain loss of an unlinked session. New-login linking is implemented below; existing-account merging and external verification remain unfinished.
- Final hosted smoke checks pass for the safe public catalog, denied public access to private records, and deployed Edge Function authentication/validation. Security advisors report no errors after the saved-pets/drafts migration.

## Appointments, handover, and aftercare

- Added a dedicated adoption journey route linked from Home, My Journey, the staff review queue, notifications, and factual conversation cards. It retains the application's answers, care requirements, status history, actual shelter, appointments, handover acknowledgment, and check-ins after the public listing is archived.
- Staff propose interviews, pet meetings, and handover appointments. Adopters confirm, decline, or request another time. Replacements cancel old proposals; version checks reject stale actions; retries reuse a proposal. Meeting completion never approves an application automatically.
- Staff review queues now filter the active shelter on the server and include user/workspace/shelter in their cache keys.
- The adopter acknowledges care, support, and readiness for handover. Staff separately confirm identity, care discussion, shared records, and acknowledgment before explicitly completing adoption. Existing animal-first locking and reservation rules remain intact.
- Completing handover creates private follow-up records due in 7 and 30 days. Due check-ins accept updates and a request for help; shelter staff respond and mark them reviewed. Home and the shelter workspace show upcoming appointments and aftercare tasks.
- Application events and appointment actions create factual system cards in the owning shelter conversation. Application notifications open the exact journey. Email queueing requires a verified address, while guest notifications remain available in-app.
- The hosted test uncovered that migration `20261117091659` had been recorded with zero statements because deployment picked up the file before its SQL was written. A separate repair migration now installs the missing tables/RPCs without rewriting hosted history. A regression test exercises both the fresh-install path and that exact empty-history scenario.
- The hosted adoption test passed using isolated anonymous guest and staff sessions: draft removal, stable submission retry, saved-pet identity after adoption, restored sessions, another shelter's denial, proposal/reschedule/confirmation, explicit approval, both handover acknowledgments, 7/30-day records, due check-in response, actual staff messaging, and immediate membership revocation. Its initial submission runs under authenticated guest claims inside a private fixture transaction, then all later steps use real REST clients. Temporary fixtures were removed.
- The hosted concurrency check passed: competing approvals produce exactly one reservation and duplicate active applications are rejected. Its fixtures now use an isolated shelter so test updates never enter real shelter inboxes.
- Final hosted verification passed after the notification-target adjustment, including exact application notification links; security advisors reported no errors. API clients and native bundle exports do not yet prove two-device native interaction or email-link recovery. Sample appointment/aftercare metadata persists separately; full sample app/pet hydration and a shared sample-shelter selector remain in the demo section.

## Recovery login implementation

- Added Save my account / Login and recovery from Profile and Settings. Recovery remains accessible to an incomplete profile so a guest can secure unfinished onboarding.
- A guest requests email verification using `updateUser`, verifies the email link or code, and then sets a password on the same identity. Unfinished requests persist, and long-lived sessions can request/resend a reauthentication code when the provider requires it.
- Google appears only when enabled and uses `linkIdentity`, preserving the guest UID. Project demo cannot change live credentials.
- Callback handling shares one code exchange between the browser result and deep-link listener. It validates the expected guest UID, blocks unsolicited account replacement, preserves internal return-to-pet destinations, and routes password recovery correctly.
- Return destinations are stored on the device, so the existing exact callback URLs remain unchanged. Automatic approval review rejected an attempted wildcard allowlist expansion; the process did not run, the local wildcard edit was reverted, and no hosted Auth settings were changed. This safe alternative does not require broadening redirect permissions.
- All 98 tests and both native exports pass. The public Auth settings endpoint confirms guest, email, and Google are enabled and email verification remains required. Maestro 2.8.0 is available locally; its driver successfully inspected the signed-in recovery screen. The existing simulator has real account details and incomplete onboarding, which were preserved, and its original profile-setup route was restored.
- Actual email delivery, Google consent, and guest linking through a complete native interaction are still unverified. Existing-account merging is the next required section. Until that merge exists, ordinary sign-in from a guest routes to account recovery instead of silently replacing its session.

## Existing-account merge section

- Added a service-only, atomic merge command and a dedicated Edge Function. The endpoint validates both guest and destination access tokens using Auth before deriving either user ID. Direct mobile RPC calls are denied.
- An isolated destination sign-in leaves the guest session active. Explicit confirmation combines records; only a confirmed server response activates the destination account. SecureStore retains the destination login for retry after a lost response or restart. Retired guest sessions cannot create new records and route to the destination sign-in flow.
- Saved pets, applications, appointments, handover/aftercare, rescue ownership, volunteer memberships/requests, notifications, attachments, and conversations move together. Same-shelter threads combine and previous conversation links resolve to the authorized destination. Restrictions remain in force.
- Completed adoptions and immutable application snapshots remain intact. Duplicate active applications are withdrawn with a recorded reason while preserving an existing reservation. The destination's completed profile takes priority; guest profile answers and conflicting drafts remain readable in Combined account history.
- The migration and named Edge Function are deployed. All 108 local tests and TypeScript pass; iOS and Android bundles export successfully. Hosted security advisors report no errors.
- The hosted integration test passed with separate real guest/permanent sessions: dual-session proof, invalid-token rejection, denied direct RPC, repeatable merge, reservation and completed-history retention, combined messages, old-link resolution, saved pets, draft archive, and retired-source write denial. Temporary records and Auth users were removed without sending email.
- Existing-account merge currently supports email/password destination sign-in. Google linking to a new login is implemented separately; Google-only existing-account merge, full native interaction, email verification, and two-device acceptance checks remain unfinished. No claim of full project completion is made.

## Rescue and volunteer routing section

- Rescue submissions now require an explicitly selected receiving shelter, a persistent signed-in or guest identity, completed personal onboarding, contact information, and consent. The Edge Function derives the reporter from the verified token; the service-only database ingress validates the profile and shelter and preserves submission retries. It no longer silently routes every report to the first shelter.
- The shared shelter selector is connected to the native/web rescue form and volunteer application. Rescue name/contact and volunteer experience/availability reuse personal onboarding information where available.
- Volunteer applications store availability, experience, contact, consent, and the submitted profile snapshot for the selected shelter. Stable request keys make repeated sends return the original request; conflicting retries and duplicate pending requests are rejected. Administrators see the supplied answers during review, and applicants see the decision reason.
- Staff rescue queues filter the active shelter and use identity/workspace/shelter cache keys. Assignment candidates come from a dedicated authorized RPC returning only volunteers approved by that shelter. Activity report queries also separate live/demo data.
- The incremental migration and the updated `submit-rescue-report` Edge Function are deployed. All 114 tests and TypeScript pass; iOS and Android bundles export successfully.
- The isolated hosted test passed through real Auth/Edge/REST clients: explicit receiving shelter, report retry, anonymous volunteer application and approval, unrelated shelter denial, assignment offers, no location access before acceptance, accepted-only location/progress, completion, exact reporter notification targets, and immediate membership revocation. Temporary shelters, reports, requests, assignments, notifications, and Auth users were removed.
- Private rescue photo uploads, exact rescue/assignment detail screens, reporter/staff contextual conversation entry points, resolved-rescue intake, and native device interaction are still required before the full rescue section is complete.

## Private rescue journeys and intake section

- Added exact rescue report and assignment routes, linked from My Journey, notifications, report receipts, and workspace cards. Reporters see their own shelter, report, photos, and history; volunteers receive a separate assignment view with safety instructions, explicit accept/decline/progress/completion actions, and no exact location or evidence before acceptance.
- Optional rescue photos use a new private Storage bucket and a token-verified upload endpoint. The server bounds image size and dimensions, decodes/re-encodes JPEG/PNG input without metadata, registers at most six evidence files, and returns the same record for identical retries. Conflicting retry payloads are rejected and redundant uploads removed. The app retains failed selections and requests short-lived authorized photo URLs.
- Photo reads require reporter ownership, staff membership in the receiving shelter, or an accepted assignment with current volunteer membership. Completing/cancelling the assignment or revoking membership denies new photo access. Signed URLs already issued remain usable until their short expiry. Project demo photos remain local in a separate device store.
- Shelter staff can open a contextual reporter conversation and request clarification. The hosted test exposed a prior rule requiring the customer to send the first message. A separate follow-up migration now permits first contact only for an authorized rescue, application, or appointment owned by that customer and shelter. Staff still cannot contact arbitrary customers. Adoption journey chat entry also uses this path when no thread exists.
- A resolved report can create one linked animal intake through the existing editor. Shelter ownership derives from the report, retries return its existing intake, and the resulting listing stays a private draft until separate assessment, photos, and publication review. Reporters do not receive private intake IDs or care notes.
- Both incremental migrations and the named `upload-rescue-media` function are deployed. All 120 local tests and TypeScript pass, both final native bundles export, and hosted security advisors report no errors.
- The extended isolated hosted test passed actual PNG upload/re-encoding, metadata removal, upload retry, signed URL isolation, assignment-gated photos and location, contextual first staff reply, a single unpublished intake, reporter updates, and membership revocation. Storage files, temporary workflow records, shelters, and Auth users were removed.
- Full native interactions, multi-shelter workspace polish, volunteer request/assignment visibility in My Journey, and the complete persisted sample dataset still need verification/integration. The overall project remains active.

## Discovery, shelter profiles, and volunteer journeys

- Replaced the leftover-pets “Recommended” row with a private preference-suggestion RPC. It ranks the complete published, available catalog before selecting six pets, prioritizes selected species and then age/size, and returns only the existing public pet projection plus explicit match attributes. Age, home information, and contact never determine adopter eligibility or hide the search catalog.
- Home explains the attributes that actually match. No-preference results are general discovery; a no-match result explicitly explains that no currently available pet matches and still offers the catalog and preference editor. Native testing found and corrected a misleading heading in that fallback.
- Public shelter pages show visiting arrangements, requirements, and the adoption process, with clear contact prompts when the shelter has not published them. An active-shelter administrator can edit these public details through a version-checked form. Other users, ordinary staff, and administrators of another shelter cannot edit them; concurrent stale edits are rejected.
- My Journey includes owner-only volunteer requests and authorized assignment offers/history. Exact request screens retain submitted answers and decisions, distinguish approval history from current access, and expose scoped administrator review. Decision notifications open the exact request. Journey records reconcile on screen focus/foreground, with a manual refresh control.
- The incremental migration is deployed. All 128 tests and TypeScript pass; both native exports pass; hosted security advisors report no errors. The extended isolated integration suite passed admin ownership/stale editing, safe public shelter details, suggestion results, private volunteer work, exact decision notification targets, revocation, and the existing rescue/photo/intake journey. Its temporary API fixtures were removed.
- Created an isolated native test simulator without changing the existing signed-in device. A current-source packager runs separately on port 8082. Expo Go's floating developer tool overlapped Skip and was disabled only on that test device; a verified IPv6/IPv4 packager mismatch was corrected using the LAN listener.
- Actual native guest checks passed: Skip reaches Create account/Continue as guest/Log in; guest signup enters personal onboarding; About you and cat interests persist; terminating/relaunching Expo Go resumes step 3 of 5; senior/small choices and explicit consent complete onboarding; Home and My Journey remain accessible after another restart. The hosted profile retains the same guest UID and completed state. The native no-match fallback and My Journey volunteer entry were inspected with Maestro screenshots. Reusable opt-in flows are in `tests/native`.
- Public shelter message/volunteer entry points and the visiting/adoption sections also passed native interaction checks. The clearly labelled native guest is retained in its isolated simulator for the remaining cross-device adoption/messaging checks. Its exact fixture identity is recorded locally under `/private/tmp/pawlink-native-fixture.json`; cleanup must target that identity only. The original simulator and development server on port 8081 remain intact.
- Native administrator profile editing, positive-match preference editing, permanent-account verification, the complete persisted demo dataset, and two-device adoption/messaging remain unverified or unfinished. The full objective remains active.

## Project demo workspace section

- The sample workspace is now one persistent, resettable dataset per signed-in person, stored only on the device. `src/modules/pets/demo-fixtures.ts` builds it (pure, unit-tested) and `demo-dataset.ts` stores, hydrates and resets it. It never reads or writes live records, and leaving the demo restores the real account, memberships and active shelter immediately.
- Seeded together so every view agrees: Happy Tails Rescue, Bayside Paws Haven and Second Chance Sanctuary with the eleven existing pet photos; the person's applications under review (Luna), at interview with a proposed appointment (Archie), approved with a reserved pet and confirmed handover (Bruno), and completed with handover acknowledgments and 7/30-day follow-ups (Maple); other sample customers' submitted, under-review and rejected applications for the staff queues; three shelter conversations plus another customer's thread; a triaged rescue report from the person, a new report for triage and an offered volunteer assignment; an approved volunteer request and a pending one for administrator review; linked notifications; two saved pets and a completed sample profile.
- Sample API changes (pets, rescue, volunteer and journey APIs) persist automatically after each call, so actions survive restarts. Without a shelter, sample lists show only the viewer's records, matching live policies; staff queues always filter the selected sample shelter.
- Settings has a clearly labelled Project demo section: Use sample workspace, a sample-shelter selector, Reset sample data (with confirmation), and the View as role switcher with a note that sample roles never change real access. No environment variable is needed.
- The shelter workspace now names the active shelter and role (live and demo) with a Switch link. Fixed a My Journey crash when tracked items exist (a style array passed through a Link with asChild).
- Verified natively on the dedicated simulator with `tests/native/project-demo.yaml`: enable, choose Bayside, staff workspace scoped to Bayside (2 applications under review), reset, adopter My Journey and Messages showing the seeded journey, persistence after terminating Expo Go, and live data restored after leaving. All 133 tests and TypeScript pass; iOS and Android bundles export.
- Limitations: the shelter inbox keeps its own shelter tabs rather than following the selected sample shelter; sample staff are fictional names, not separate accounts. Separate real staff accounts for two-device checks remain part of the messaging section.

## Staff invitations and workspace section

- Migration `20261117142134_shelter_staff_invitations` (deployed): administrators of a shelter create single-use staff or administrator invitations, optionally bound to an email, valid for 7 days. The code is returned once and stored only as a SHA-256 hash. Accepting requires a signed-in permanent (non-guest) account, grants exactly the invited role at that shelter, is rate limited, audited, and notifies the inviting administrator. Administrators list and revoke their own shelter's invitations and see their shelter's team. Public signup still creates only an adopter membership, and authenticated users cannot insert memberships directly.
- People & access is now scoped to the active shelter: invite form (code shown once with a Share action), invitation list with revoke, and the team with per-shelter role changes (`set_member_role` now always receives the active shelter). The previous all-profiles access table, which mixed roles from every shelter, is removed. A Join a shelter team screen (Settings) redeems codes and refreshes memberships; guests are directed to save their account first; the Project demo explains invitations are live-only.
- The workspace names its active shelter and role on every view; the shelter inbox follows the active shelter (live or sample) instead of its own tabs. Staff listings are filtered to the active shelter on the server, and listings, notifications, assignments, profiles and audit caches are keyed by live/demo workspace, user and shelter.
- Verified: four new local database tests (exact role/shelter grant, code never stored, used/revoked/expired/unknown/wrong-email rejection, admin-only and cross-shelter denial, guest denial, signup and direct-insert protections); a hosted rollback-only check of the deployed functions with temporary fixtures (guest rejected, staff join, admin list/team) that left no records; security advisors report no errors (new items are the expected no-policy and authenticated-definer notices). Native on the dedicated simulator: guest join gating, administrator workspace for Second Chance Sanctuary with the team section and role-change dialog, and the inbox following the active shelter. All 137 tests and TypeScript pass; both bundles export.
- Limitation: a full live invitation round trip through the native screens needs a second permanent account (email verification), which belongs to the account-verification section. Invitation delivery is by sharing the code; no email is sent.

## Account verification section

- Existing-account merge now also supports **Google-only accounts**: "Sign in with Google to review" runs the Google login on the isolated, non-persistent merge client, so its code exchange never replaces the open guest session; the same destination checks (not a guest, not the same account, same destination when resuming, the earlier merge destination) now live in a tested pure function used by both password and Google paths. The merge Edge Function and SQL already accepted any permanent destination.
- Checked live Auth settings: anonymous, email and Google enabled; email confirmation required. The redirect allowlist cannot be read from here; it includes `pawlink://auth/callback` but not the Expo Go test address, so emailed links and Google cannot return into Expo Go until the exact test address is added (the emailed code path works regardless).
- Native on the dedicated simulator: Save my account (email + Link Google) and Combine accounts (password + Google) render for the guest; tapping Google opens the iOS authentication sheet for the PawLink Supabase domain; cancelling keeps the guest signed in, and the hosted fixture remains anonymous, unlinked and unmerged. Credentials were not entered.
- The steps that need the user's own inbox, Google login or an Auth setting are written out in `docs/account-verification-checklist.md`.

## Native workflows section

Run through the actual screens on the dedicated test simulator, in the Project demo (sample records only; the original simulator and its account were not touched).

- **Adoption:** save a pet → ask about it (conversation with a context card) → application draft auto-saved, resumed and submitted, with field validation → staff start review → propose an interview (new quick-pick times) → adopter confirms → staff approve (all four human-review checks, now also enforced in the demo) → handover proposed, which cancels the open interview → adopter confirms and acknowledges → staff record the completed handover. The journey then shows the adoption as complete.
- **Aftercare:** the adopter sends the due day-7 check-in; staff at the owning shelter respond and mark it reviewed; the adopter sees the response. The day-30 check-in stays locked until its date.
- **Rescue:** report to a chosen shelter (urgency, consent and shelter validation) → reference receipt → staff triage → offer to an approved volunteer with safety instructions → the volunteer accepts and only then sees the private location → shares progress → completes (location hidden again) → staff resolve → record animal intake, which opens the new draft listing for that shelter.
- **Volunteer:** request to a chosen shelter (20-character reason gate, consent) → administrator at that shelter approves with a note → the applicant sees Approved, the note, and the volunteer dashboard link.

Problems found on device and fixed:
- Sample shelters were rejected by the rescue form (it required a UUID); the server function still requires one.
- Approved volunteers (including the viewer) could not be offered rescues in the demo; demo volunteer progress was filed under the animal, not the assignment; a demo intake was filed under the wrong shelter, so the new listing showed "Listing not found"; demo volunteer requests had no applicant name or decision note.
- The staff action sheet was covered by the keyboard (note and Confirm hidden). Staff forms had invisible input boxes and no focus ring, and did not move fields above the keyboard.
- Selected choice chips used dark text and a blue check on blue; attention badges ("Urgent") were nearly invisible. Both now use the readable ink; attention chips use the theme yellow.
- Raw validator messages on the intake form; a rescue-note hint that talked about adopters; an offer link on resolved reports; "before deciding" copy on ended assignments; dashboard links to a section did nothing after moving between sections in-app; an approved volunteer was shown the request form again.

Verified: all checks pass (143 tests, TypeScript); iOS and Android bundles export. The test simulator was returned to Adopter view with the Project demo off.

Limitation: these runs use the Project demo, so every shelter-side step was performed by one person switching sample roles. The same steps against live data with a separate staff account belong to the two-device section. Photo selection (rescue evidence, listing photos) was not exercised because it needs the system photo picker.

## Two-device messaging section

Two simulators against the hosted project: the dedicated test simulator as the test guest (adopter), and a second "PawLink Staff Device" signed in by the owner with a Happy Tails Rescue staff account (granted on the owner's request, audited).

- Routing: the guest's message to Happy Tails appeared in that shelter's inbox under the guest's name, live and with an unread count, and nowhere else.
- Text both ways, a photo attachment (stored privately, shown to staff through a short-lived signed link), and sender labels ("Shelter staff").
- Delivery and read: each side's message changed from "Sent" to "Read" once the other side opened the conversation, without a manual refresh.
- Persistence: after force-quitting Expo Go on both simulators, both reopened with all three messages, the photo and the read markers. The database held exactly 3 messages and 1 attachment.
- Retry without duplicates: the deployed `send_shelter_message` returns the original message for a repeated client key and rejects a changed payload (checked as the test guest inside a rolled-back transaction; nothing left behind), as does the local database test. The app keeps the same key for "Retry the same message".
- Access removal: with the staff role removed, the server refused the inbox and the conversation (42501). The app now reloads the account's roles when that happens, so shelter controls disappear at once; the conversation error screen no longer shows a raw route header. The role was then restored and the inbox returned.

Limitation: the device-level offline/lost-response run was skipped by choice. A simulator cannot go offline on its own, and cutting the Mac's network was declined, so retry is covered by the server check above rather than on a device. Test data: the guest ↔ Happy Tails conversation stays for later cleanup with the fixture guest (recorded in the fixture file); the staff simulator still holds the owner's signed-in session until it is deleted.

## Final integration section

- **Public health summary:** listings gain vaccination, spay/neuter and microchip status, a last health-check date and a short public summary. Staff fill them in a new "Public health" card in the listing editor; any change returns the listing to draft for administrator review. Unknown facts stay hidden. Private medical notes remain a separate record and are never returned by the public catalogue. Seen on device in the Project demo (Milo).
- **Pet page:** now shows where the pet lives and how adopting works at its shelter (from the shelter's public profile), alongside care and health. Seen on device with live data.
- **Email:** queueing only for confirmed addresses is tested, and a rolled-back claim against live data returned only verified, non-guest recipients. The worker rejects calls without its secret. Claiming now also re-checks verification (tested). Nothing schedules the worker yet; the owner steps are in `docs/email-delivery-checklist.md`.
- **Audit:** every acceptance item rated by evidence in `docs/acceptance-audit.md`.
- Migration `20261118023210_public_health_and_delivery_recheck` is written and tested locally, but **not applied**: the hosted apply was declined. Until it is applied, live pets show no Health section and the server ignores the editor's health fields; nothing else changes.
- Verified: 150 tests and TypeScript pass; iOS and Android bundles export.

## Remaining required work

See `docs/acceptance-audit.md` for the full rating. Outstanding:
1. Apply migration `20261118023210_public_health_and_delivery_recheck` to the hosted project.
2. Start email delivery (`docs/email-delivery-checklist.md`).
3. Owner account steps (`docs/account-verification-checklist.md`): new-account confirmation, Google redirect, merge round trip, live invitation round trip.
4. Device checks not yet run: offline retry, a live guest application with a staff reply, tapping each notification type, cross-shelter denial with a second live shelter.

## Verification boundary

Do not equate TypeScript/unit tests with working shared chat or successful guest onboarding. Hosted configuration, migrations, integration tests and actual device flows still require verification.
