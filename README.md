# PawLink

A single-shelter adoption app built with **Expo / React Native / TypeScript and Supabase**. The same application supports Android, iOS, and responsive web.

## Run

```sh
npm install
npm run dev           # Expo; press w for web, a for Android, or i for iOS
npm start             # Alias for npm run dev
npm run web           # http://localhost:8081
npm run android
npm run ios

# Production web export and local preview
npm run export:web
npm run preview       # http://127.0.0.1:8081
```

The supplied Supabase project is configured in the ignored `.env.local` file. Expo uses `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`; the `NEXT_PUBLIC_*`, server component, and middleware snippets are for Next.js and are not used by this React Native application. `@supabase/ssr` is installed as requested but the mobile client uses `@supabase/supabase-js` directly.

Sign in normally, then open **Settings → Project demo** to switch the local workspace between adopter, volunteer, staff, and administrator views. The **Load demo data** button uses the fictional Cloudinary-hosted pet profiles and in-memory actions without changing Supabase roles or production records. These project controls are intentionally available to every signed-in account and are not suitable for a production release.

The mobile sign-in screen also supports Google and Apple through Supabase OAuth. Enable those providers in the Supabase Auth dashboard and allow `pawlink://auth/callback` (and `exp://**` for Expo Go) as redirect URLs before device testing.

Cloudinary URL generation is available through `@cloudinary/url-gen`. Set `EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME` to build public delivery URLs with `src/lib/cloudinary.ts`. Cloudinary API keys and secrets must remain on a trusted server. Existing pet-photo uploads continue to use the private, sanitized Supabase Storage path until a server-signed Cloudinary upload flow is configured.

## Implemented

- Landing page, paginated catalog with URL filters, photo galleries and pet profiles.
- Registration, email verification/resend, sign-in, password recovery and global sign-out.
- Multiple approved roles per user; registration creates adopters only.
- Staff intake, private medical/custody notes, listing edits, administrator review, rejection, reapproval and archival.
- Private adoption applications, human-reviewed checklist, interviews, atomic reservation, withdrawal, failed placement and completed handover.
- Private rescue reports with idempotency, rate limits, manual triage and staff response.
- Volunteer access requests, approval, assignment offers, accept/decline, restricted location access, progress and completion.
- Adopter, staff, volunteer and administrator dashboards; status timelines and sensitive-action audit records.
- Validated and sanitized photo uploads, private Storage buckets and signed image URLs.
- In-app notifications, an email outbox with leases/backoff, a Resend adapter and an explicit development console adapter.
- Retention SQL, a proposed daily retention schedule (disabled pending owner approval), accessible forms, a web manifest and an offline page that never caches private data.

Donations, payments, inventory, SMS/push, public rescue feeds, chat, maps, live tracking, automated matching/scoring and multi-shelter support remain out of scope.

## Supabase setup

```sh
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase db push
supabase config push
supabase functions deploy --use-api
```

The migrations, Edge Functions and authentication configuration have been deployed to the supplied project. SQL migrations are the source of truth. For local Supabase, install Docker and run `supabase start`; auth emails appear in its local mail viewer. Docker is not required for the PGlite database test suite.

All browser/mobile reads use RLS or narrow public RPC projections. Workflow writes use named RPC commands. Public clients have no direct table-write grants. `private.*` helpers and worker RPCs are inaccessible to app users. Expected Supabase advisor notices for authenticated `SECURITY DEFINER` RPCs are documented in [the architecture contract](docs/architecture.md).

### First administrator

Register and verify the intended owner’s email through the app, then run:

```sh
npm run admin:bootstrap -- owner@your-shelter.org
```

This one-time CLI operation refuses to run after an administrator exists and writes an audit event. Later role changes happen through **Dashboard → People & access**. The app has no public bootstrap endpoint or default privileged password.

### Email notifications

In-app notifications work immediately. External email needs a verified sender and provider credentials. Until configured, business actions commit normally and delivery jobs remain queued.

Set `RESEND_API_KEY` and `EMAIL_FROM` in your local shell, decide whether the
currently queued emails should be sent or skipped, then run one of:

```sh
npm run setup:notifications -- --backlog=send
npm run setup:notifications -- --backlog=skip
```

The setup script requires this explicit choice, writes provider credentials to Edge Function secrets, stores a randomly generated worker secret in Supabase Vault, and schedules delivery every five minutes. `send` leaves existing pending messages eligible for delivery; `skip` marks them failed before scheduling. It removes its temporary secret files. Never put provider or service-role credentials in `EXPO_PUBLIC_*` variables. For local testing only, `EMAIL_PROVIDER=console` logs notification IDs and titles without recipient addresses.

Supabase Auth’s verification/recovery email delivery is separate. Configure production SMTP in the Supabase Auth dashboard; the default sender has provider restrictions. Native callback scheme is `pawlink://auth/callback`; web development callback is `http://localhost:8081/auth/callback`. Add the final deployed web origin before release. Use a development build with the `pawlink` scheme to validate email links on a device.

### Sessions

Supabase manages password hashing and email verification. Access tokens expire after 15 minutes; refresh tokens rotate with a 10-second reuse interval. Mobile sessions use Expo SecureStore, split into bounded chunks. Web session tokens remain in memory; only the PKCE verifier uses `localStorage`, with a one-hour expiry, so email links can open in another tab on the same browser and origin. The verifier is removed after exchange; access and refresh tokens are never put in browser storage. Links opened in a different browser, on a different origin, or after the verifier expires require a fresh email; an already verified account can sign in with its password. The web preview requires sign-in after a full reload. Bearer authorization is explicit, so a cookie-based CSRF strategy does not apply. Global sign-out revokes refresh sessions; issued access tokens can remain valid until expiry. Role revocation is checked against database membership on every protected operation.

## Validation

```sh
npm run check             # TypeScript + PostgreSQL domain/RLS tests in PGlite
npm run export:web
npx expo export --platform ios --platform android
npm run test:e2e          # Run the demo preview on :8082 first
npm run test:remote       # Opt-in private disposable concurrency fixtures on linked Supabase
```

Browser tests cover catalog filtering, a 320px report form, WCAG checks, adoption from submission through handover, and private rescue triage. PGlite executes the actual migration SQL against minimal Supabase Auth/Storage shims; it is not a substitute for hosted Auth, Storage, Edge Function, or device testing. The remote concurrency script races real database transactions and removes its exact fixture records in `finally`.

GitHub Actions runs types, database tests, all platform exports, and browser tests. The native exports validate Metro/Hermes bundles; signed device binaries and store submission are separate release steps.

## Operations

- Replace the shelter name/contact settings in `.env.local` with verified public details before release. `hello@example.org` is a placeholder, not a monitored address.
- Proposed cleanup removes closed rescue contact/location data after 180 days and unsuccessful application answers after one year. Automatic cleanup is disabled pending owner approval; its reviewable script is `supabase/operations/enable-retention.sql`. Completed placements remain for shelter accountability.
- Do not put personal details into public profile text, status reasons, or audit metadata. Status reasons are visible to the relevant applicant/reporter.
- Monitor the administrator delivery queue, Edge Function logs and scheduled-job results. Email jobs stop after eight failures. A provider’s idempotency retention window limits guarantees after unusually long delivery outages; delivery is at least once.
- Configure database backups/PITR according to your Supabase plan, and back up Storage objects separately. Verify restoration before release. No paid plan or backup purchase is made by this repository.
- Public photo URLs are signed for 15 minutes; already-issued links remain usable until they expire after archival. Medical/private-file buckets have no anonymous access.
- The upload path accepts JPEG/PNG up to 5 MB and 12 megapixels, re-encodes pixels to remove EXIF/GPS, and limits listings to six photos.

See [architecture and permission rules](docs/architecture.md) and [release verification](docs/release.md).

Hero/sample photography: [Unsplash photo source](https://images.unsplash.com/photo-1552053831-71594a27632d). Sample pet names and stories are fictional; they are used only in demo mode.
