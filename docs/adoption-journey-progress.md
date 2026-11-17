# Complete adoption journey implementation

Source of requirements: the user-approved “PawLink: A Complete Shelter Adoption Journey” plan attached on November 17, 2026. The entire plan remains the completion target.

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

Local checks: 77 tests pass and TypeScript passes. Current iOS and Android exports pass, including shelter attribution, saved pets, application drafts, and explicit Realtime authentication. Simulator inspection confirms the welcome tour renders; the new forms and saved-pets screens still need native interaction checks.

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
- Guest profiles are labelled and logout/device-reset confirmations explain loss of an unlinked session. The actual Save my account linking/merge flow remains unfinished.
- Final hosted smoke checks pass for the safe public catalog, denied public access to private records, and deployed Edge Function authentication/validation. Security advisors report no errors after the saved-pets/drafts migration.

## Remaining required work

1. Finish server ownership integration: request/ingress shelter routing, active-shelter query filters and cache namespaces, invitation flow, persisted separated demo fixtures, hosted migration/config verification.
2. Finish account verification/deep-link device checks, guest recovery and authenticated account merging. Verify five-step onboarding on a real connected anonymous session and on a second device.
3. Finish hosted/device messaging verification, especially Realtime delivery, reconnect, attachment processing, read state, and revocation; add appointment context and factual workflow update cards as adoption records are implemented.
4. Saved pets and preference suggestions, shelter details/hours/policies, application drafts and snapshots, appointments and responses, review/reservation/handover, 7/30-day follow-ups and linked notifications.
5. Shelter-specific rescue reports/photos/intake, volunteer requests/approval/offers/accepted assignment access.
6. Five-tab mobile journey; complete shelter workspace; three distinct shelter names; eleven existing photos; sample fixtures across workflow stages; staff accounts.
7. Database isolation/concurrency tests, native builds, live cross-account and two-device checks covering every acceptance scenario in the approved plan.

## Verification boundary

Do not equate TypeScript/unit tests with working shared chat or successful guest onboarding. Hosted configuration, migrations, integration tests and actual device flows still require verification.
