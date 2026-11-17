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

## Remaining required work

1. Finish server ownership integration: request/ingress shelter routing, active-shelter query filters and cache namespaces, invitation flow, persisted separated demo fixtures, hosted migration/config verification.
2. Finish account verification/deep-link device checks, guest recovery and authenticated account merging. Verify five-step onboarding on a real connected anonymous session and on a second device.
3. Finish hosted/device messaging verification, especially Realtime delivery, reconnect, attachment processing, read state, and revocation; add appointment context and factual workflow update cards as adoption records are implemented.
4. Preference suggestions and shelter details/hours/policies; native interaction verification for saved pets, drafts, appointments, reservation, handover, follow-ups, and their notification links.
5. Shelter-specific rescue reports/photos/intake, volunteer requests/approval/offers/accepted assignment access.
6. Five-tab mobile journey; complete shelter workspace; three distinct shelter names; eleven existing photos; sample fixtures across workflow stages; staff accounts.
7. Database isolation/concurrency tests, native builds, live cross-account and two-device checks covering every acceptance scenario in the approved plan.

## Verification boundary

Do not equate TypeScript/unit tests with working shared chat or successful guest onboarding. Hosted configuration, migrations, integration tests and actual device flows still require verification.
