# Release verification

## Verified in this workspace

- 21 database tests pass against the actual migration SQL in PGlite, including Supabase-style global default grants.
- Four Playwright flows pass: catalog/filter/320px accessibility and keyboard activation; staff intake/photo/administrator publication; adopter review/reservation/handover; and private rescue triage/resolution.
- Two races against the linked Supabase database pass: competing approvals and duplicate active application inserts. All private test fixtures were removed.
- Live API smoke checks pass for public projections, private-table denial, protected RPCs and Edge Function guards.
- Web, iOS and Android exports pass. Production web navigation, live-mode isolation and the non-sensitive offline fallback pass.
- npm audit reports zero vulnerabilities after the documented dependency overrides.
- Six database migrations and three Edge Functions are deployed. Anonymous function execution is limited to `get_public_pets` and its private image-policy helper.
- Automated retention remains disabled; the proposed schedule requires owner approval. External notification email remains unconfigured until a verified sender/provider is supplied.

## Required configuration

- Register and verify the initial shelter owner; grant administrator access with `npm run admin:bootstrap -- email`.
- Set a real shelter contact address and name; verify public shelter identity and handover arrangements.
- Configure Auth SMTP and a verified sender for notification email; run the notification setup script.
- Add the final web origin to Auth redirect URLs. Native deep links use the `pawlink` scheme in a development or release build.
- Select backup/restore settings appropriate to the Supabase plan; include Storage backups.
- Run signed iOS/Android builds on actual devices, including email callbacks, SecureStore, photo permissions, virtual keyboard and screen readers.

## Manual workflow checks

1. Register two adopter accounts and approve staff/admin/volunteer memberships through the owner dashboard.
2. Staff creates an animal, private care notes and a draft; uploads a sanitized image; submits for review.
3. Confirm visitors cannot see that draft, private medical data, or raw Storage objects. Admin reviews photos/text and publishes.
4. Apply as adopter A. Verify adopter B cannot read or withdraw that application through the API.
5. Review, arrange interview, approve using all four checklist items; verify animal is on hold. Complete handover and verify adopted state and archived public listing.
6. Repeat with a failed placement and a withdrawal after approval; verify the reservation is released.
7. Submit a private report. Staff triages it, offers an assignment, and volunteer accepts/declines. Confirm reporter contact is never exposed to the volunteer and location appears only after acceptance.
8. Confirm every sensitive action creates an audit record, and a provider failure leaves the decision committed with a retryable outbox job.
9. Test 320px width, keyboard-only form submission, error announcements, image descriptions and screen-reader status labels.
10. Test offline navigation: the offline page must not claim an application/report was submitted or expose cached private data.

## Known release boundaries

The repository does not purchase hosting, configure an external SMTP account, provision app-store signing identities, or choose a legal retention policy on the shelter’s behalf. Operational queues currently show the latest 100 records; extend them with cursor pagination as the shelter grows. Web session persistence deliberately requires reauthentication after a full reload. Signed photo links have a short expiry but cannot be instantly revoked once issued. The native bundles and web flow tests are necessary checks, not a substitute for final device QA.
