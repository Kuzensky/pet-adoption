# PawLink

**A pet adoption and animal rescue app: our final project for Advanced Software Engineering.**

PawLink connects people who want to adopt with animal shelters, and gives the community a safe way to report animals that need rescue. It runs on Android, iOS and the web from one codebase, built with **Expo / React Native / TypeScript** and a **Supabase** (PostgreSQL) backend.

---

## About the course project

| | |
|---|---|
| **Course** | Advanced Software Engineering |
| **School** | Batangas State University |
| **Section** | _TBD_ |
| **Instructor** | _TBD_ |
| **Academic year** | _TBD_ |

### Team

| Member | GitHub |
|---|---|
| Christian Nayre | [@Kuzensky](https://github.com/Kuzensky) |
| John Alcaraz | [@JohnAlcaraz02](https://github.com/JohnAlcaraz02) |
| Daniel B. Villanueva | [@Daniel-B-V](https://github.com/Daniel-B-V) |

### The problem

Shelters often handle adoption applications, rescue reports and volunteer coordination through scattered chats, spreadsheets and paper forms. Applicants can't see where their application stands, staff can't track who is doing what, and sensitive details such as a reporter's location or an animal's medical notes can leak through informal channels.

### Our objectives

1. Give adopters a single place to browse pets, apply, and follow their application from submission to handover.
2. Let anyone report an animal in need privately, with staff triage and volunteer assignment.
3. Give shelter staff and administrators tools to manage listings, applications, rescues and volunteers.
4. Enforce privacy and permissions **in the database**, not just in the app's UI.
5. Apply the software engineering practices taught in the course: requirements, architecture, version control, testing and continuous integration.

---

## Software engineering practices

| Practice | How we applied it |
|---|---|
| **Requirements & scope** | We defined user roles (visitor, adopter, volunteer, staff, administrator) and their journeys, and explicitly listed what is out of scope. See [acceptance audit](docs/acceptance-audit.md) and [adoption journey progress](docs/adoption-journey-progress.md). |
| **Architecture & design** | Feature modules (`src/modules`), a typed API boundary to Supabase, and a documented [permission matrix and state machines](docs/architecture.md). UI/UX planning is in [docs/pawlink-ui-ux-plan.md](docs/pawlink-ui-ux-plan.md). |
| **Security by design** | Row Level Security on every table, writes only through named database functions, private storage buckets, signed image URLs, sanitized uploads (EXIF/GPS stripped), and an audit log for sensitive actions. |
| **Version control** | Git and GitHub with feature branches (e.g. `feat/journey-home-redesign`), conventional commit messages (`feat:`, `fix:`, `style:`, `chore:`) and merges into `main`. |
| **Testing** | Unit and database tests in `tests/` (Vitest). The real SQL migrations run against an in-memory PostgreSQL (PGlite) to check business rules and access policies. Opt-in live scripts test concurrency, messaging, adoption and rescue routing against a real Supabase project. |
| **Continuous integration** | GitHub Actions ([.github/workflows/ci.yml](.github/workflows/ci.yml)) runs type checking, the test suite, and iOS/Android bundle exports on every push. |
| **Database change management** | 27 versioned SQL migrations in `supabase/migrations` are the single source of truth for the schema. |
| **Release & operations** | [Release verification](docs/release.md), [email delivery](docs/email-delivery-checklist.md) and [account verification](docs/account-verification-checklist.md) checklists. |

---

## Features

- **Browse & adopt:** pet catalog with filters, photo galleries, pet profiles, saved pets and shelter pages.
- **Adoption workflow:** private applications, staff review checklist, interviews, reservation, withdrawal, failed placement and completed handover, with a status timeline.
- **Rescue reports:** private reports with photos and location, rate limiting, staff triage and volunteer assignment.
- **Volunteers:** access requests, approval, assignment offers (accept/decline), restricted location access and progress updates.
- **Shelter management:** animal intake, private medical/custody notes, listing review and publishing, staff invitations and role management.
- **Messaging & notifications:** in-app chat, in-app notifications and an email outbox with retries.
- **Accounts:** email sign-up with verification, password recovery, Google/Apple sign-in, guest mode and account merging.
- **Demo mode:** **Settings → Project demo** switches between adopter, volunteer, staff and administrator views and loads fictional sample pets, without changing real data.

**Out of scope:** donations and payments, SMS/push notifications, live GPS tracking and automated adopter–pet matching.

## Tech stack

| Layer | Technology |
|---|---|
| Mobile & web app | Expo SDK 58, React Native, Expo Router, TypeScript |
| State & forms | TanStack Query, React Hook Form, Zod |
| Backend | Supabase: PostgreSQL, Auth, Storage, Edge Functions (Deno) |
| Images | Supabase Storage (private), Cloudinary (demo photos) |
| Email | Resend |
| Testing & CI | Vitest, PGlite, GitHub Actions |

## Project structure

```
app/                  Screens and routes (Expo Router)
src/modules/          Feature modules: auth, pets, applications, rescue, volunteers,
                      chat, shelters, administration, onboarding, settings, activity
src/components/       Shared UI components
src/lib/              Supabase client, config, helpers
supabase/migrations/  Database schema, RLS policies and workflows (SQL)
supabase/functions/   Edge Functions (uploads, rescue submission, notifications)
tests/                Unit and database tests
scripts/              Setup and live test scripts
docs/                 Architecture, checklists and design documents
```

---

## Getting started

### Requirements

- Node.js and npm
- [Expo Go](https://expo.dev/go) on a phone, or an Android emulator / iOS simulator
- A Supabase project (for the backend)

### Run the app

```sh
npm install
npm run dev        # then press w for web, a for Android, i for iOS
```

Create a `.env.local` file (it is git-ignored) with:

```sh
EXPO_PUBLIC_SUPABASE_URL=...
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=...
EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME=...   # optional
```

Never put service-role keys or provider secrets in `EXPO_PUBLIC_*` variables. They are bundled into the app.

### Set up Supabase

```sh
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase db push
supabase config push
supabase functions deploy --use-api
```

For Google/Apple sign-in, enable the providers in the Supabase Auth dashboard and allow `pawlink://auth/callback` (and `exp://**` for Expo Go) as redirect URLs.

**First administrator:** register and verify the owner's email in the app, then run:

```sh
npm run admin:bootstrap -- owner@your-shelter.org
```

This works only once; later role changes happen in **Dashboard → People & access**.

**Email notifications (optional):** set `RESEND_API_KEY` and `EMAIL_FROM`, then run `npm run setup:notifications -- --backlog=send` (or `--backlog=skip`). In-app notifications work without this.

### Test

```sh
npm run check          # TypeScript + unit and database tests
npm run test:remote    # Opt-in: concurrency tests against a linked Supabase project
```

---

## Security notes

- Every read goes through Row Level Security or a narrow public function; clients have no direct table-write access.
- Access tokens expire after 15 minutes; refresh tokens rotate. Mobile sessions are stored in Expo SecureStore; on the web, tokens are kept in memory only.
- Uploads accept JPEG/PNG up to 5 MB and are re-encoded to remove EXIF/GPS metadata. Public photo URLs are signed for 15 minutes.
- Roles are checked against the database on every protected operation, never trusted from user-editable metadata.

See [docs/architecture.md](docs/architecture.md) for the full permission matrix and state transitions.

## Acknowledgements

Sample pet photos are from [Unsplash](https://unsplash.com). Sample pet names and stories are fictional and appear only in demo mode.
