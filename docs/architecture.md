# Product and backend contract

## Modules

`src/modules` separates auth, pets, applications, rescue, volunteers and administration. Shared UI lives in `src/components`. The typed gateway in `pets/api.ts` is the app’s Supabase boundary; its DTOs deliberately omit internal records from public pet responses. Supabase-generated schema types live in `src/lib/database.types.ts` when regenerated with the CLI. SQL migrations divide schema/RLS, workflows, media/outbox, read models and hardening. Each command owns its transaction; business state is never decided by a client-only check.

One organization owns animals and role memberships. Auth users have profiles and multiple memberships. Animals hold custody/private notes; listings hold public descriptions; medical summaries remain separate. Applications reference an animal and listing; placements record completed handovers. Rescue reports have optional reporter identities and private location/contact data. Assignments reference approved volunteers. Status histories, notifications, outbox jobs and audit events are append-only to clients.

## Permission matrix

| Operation/data | Visitor | Adopter | Approved volunteer | Staff | Administrator |
|---|---|---|---|---|---|
| Approved public listing projection | Yes | Yes | Yes | Yes | Yes |
| Private rescue submission | Yes, through rate-limited Edge Function | Yes | Yes | Yes | Yes |
| Own application/report/timeline | — | Yes | Yes | Yes | Yes |
| All applications and rescue records | — | — | — | Yes | Yes |
| Internal animal/medical records | — | — | — | Yes | Yes |
| Create/edit/submit listing drafts | — | — | — | Yes | Yes |
| Publish/reject listings | — | — | — | — | Yes |
| Adoption review/reservation/handover | — | — | — | Yes | Yes |
| Assignment safety instructions | — | — | Assigned volunteer | Yes | Yes |
| Exact assigned rescue location | — | — | After accepting only | Yes | Yes |
| Reporter contact via assignment | — | — | Never | Yes | Yes |
| Membership approval/revocation | — | — | — | — | Yes |
| Audit activity and delivery health | — | — | — | — | Yes |

Roles combine; staff/admin users also retain their adopter role. No role is trusted from user-editable Auth metadata. Registration, profile ownership, verified email and state guards are checked independently. The first administrator is bootstrapped by an authenticated project operator, never via the public client.

## State transitions

| Entity | Allowed transitions |
|---|---|
| Listing | draft → pending_review → published; pending_review → rejected → draft; published → archived |
| Material listing edit | draft/rejected/published → draft, version increment; published visibility removed immediately |
| Animal | in_care → on_hold on approval; on_hold → adopted only on handover; on_hold → in_care on withdrawal/failed placement |
| Application | submitted → under_review → interview → approved → placement_completed |
| Application exits | submitted/under_review/interview → rejected; active states → withdrawn; approved → placement_failed |
| Rescue | submitted → triaged; triaged → in_progress for manual staff response; triaged → assigned → in_progress via volunteer; active → closed; triaged/in_progress → resolved |
| Assignment | offered → accepted/declined; accepted → completed; staff closure → cancelled |

Every transition writes actor, time, previous/next state and a reason. Checklist approval requires all four explicit booleans. Animal locks are acquired before application locks. Partial unique indexes prevent duplicate active applications and multiple reservations. Handover closes other active applications and archives the listing. Idempotency retries return the original ID, while changed payloads conflict.

## RPC and error contract

The frontend calls Supabase REST RPCs such as `/rest/v1/rpc/approve_application`; a redundant `/api/v1` proxy is not needed. The function names in migrations are the command contract. SQLSTATE `PT409` represents an illegal/concurrent transition, `42501` a permission failure, `22023` validation, and `PT429` rate limiting. PostgREST maps SQLSTATE HTTP overrides; Edge Functions return `{error:{code,message},requestId}`. Catalog filters use bounded page/limit parameters. Operational queues show up to the latest 100 records per request.

Public catalog and approved-image authorization functions intentionally run as `SECURITY DEFINER` to project only safe fields without exposing base tables. Authenticated command RPCs deliberately use definer privileges to execute narrowly validated writes while direct table DML stays revoked. The Supabase advisor warns about callable definer functions; these are intentional, have empty search paths, schema-qualified references, explicit execution grants and database-tested actor/state/ownership checks. Anonymous execution is restricted to the public catalog and the private image-policy helper. Service-worker RPCs are granted only to `service_role`.

## Privacy and reliability

Private fields: rescue exact coordinates/landmarks and contacts; adopter answers/contact/interview instructions; animal custody notes and medical summaries; unapproved photo objects. The catalog returns a named allowlist and signed photo URLs. It never serializes an internal animal row. Volunteers obtain accepted-assignment location projections that exclude reporter contact details.

The notification outbox commits with business state. A separate authenticated worker leases jobs with `FOR UPDATE SKIP LOCKED`, uses a stable provider idempotency key and retries with backoff. Emails contain generic updates, not application answers or exact locations. Expired leases can be reclaimed. No email failure rolls back an adoption decision.

Anonymous rescue rate keys are salted hashes of the gateway-supplied source address and date; raw IP addresses are not stored. Hosted ingress header trust is a deployment assumption and should be verified if a custom proxy is added. Application and media limits are additionally enforced in PostgreSQL. Auth endpoints use Supabase’s configured rate limits.
