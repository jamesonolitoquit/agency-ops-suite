# LikhaOps Data Ownership and Route Matrix

Status snapshot: 2026-07-12, branch `feat/hub-likha-live-data-client`.
Authoritative boundary doc:
`deployhubph/docs/architecture/HUB_LIKHA_LIKHAOPS_BOUNDARY.md`.

Classifications:

- **HUB_LIKHA_READ** — displays HUB-owned data, must come from the signed
  internal API (`/api/internal/ops/v1`), read-only in LikhaOps.
- **HUB_LIKHA_COMMAND** — future: LikhaOps asks HUB to mutate HUB-owned data
  via authenticated command endpoints. None exist in the v1 slice.
- **LIKHAOPS_LOCAL** — LikhaOps-owned operational data; target store is
  local PostgreSQL via the Prisma baseline.
- **OBSOLETE** — duplicate writable copy of HUB-owned data, dead code, or
  test scaffolding to retire.
- **TEMPORARY_SUPABASE** — still on Supabase; keeps working until its
  feature is migrated; must not be expanded.

Active data-access layers observed (to be consolidated; do **not** expand
all three): `lib/db.ts` (Supabase anon/server), `lib/agency-db.ts` (Supabase
service-role), `lib/prisma.ts` (Prisma baseline — **zero consumers yet**),
plus the new `lib/hub-likha/` integration boundary (this branch).
`lib/ephemeral-store.ts` and `lib/test-leads-store.ts` have **no importers**
— dead code, classified OBSOLETE.

## Leads (this vertical slice)

| File | Feature | Current layer | Table | Owner | Replacement | Status | Persistence | Security notes |
|---|---|---|---|---|---|---|---|---|
| `app/leads/page.tsx` | Leads view | ~~lib/db (Supabase `leads`)~~ → `lib/hub-likha` | HUB `Lead` | **HUB Likha** | Signed API `ops:leads:read` | **MIGRATED (this branch)** | live read, no local copy | No seed fallback; explicit unavailable/auth states |
| `app/actions.ts` `createLeadAction`/`updateLeadStatusAction` | Local writable lead tracker | lib/db (Supabase `leads`) | `leads` | HUB Likha | none — violates single-writable-owner | **OBSOLETE** (no longer referenced by Leads page; delete with Supabase retirement) | n/a | Duplicate writable copy — must not return |
| `lib/db.ts` `getLeads/createLeadRecord/updateLeadStatus` | Lead CRUD helpers | Supabase `leads` | `leads` | HUB Likha | `lib/hub-likha/leads.repository` | OBSOLETE (unreferenced after this branch except actions above) | n/a | — |
| `app/api/intake/lead/route.ts` | Inbound lead push (outbox delivery target) | lib/agency-db | `leads` | HUB Likha | Deferred outbox consumer with durable handling | TEMPORARY_SUPABASE (deferred; not part of v1 read slice) | must not silently drop events | Bearer `INTAKE_WEBHOOK_SECRET`; keep disabled/unused until durable consumer exists |
| `src/lib/integration/sync-outbox.ts` | Outbox claim/ack/fail CLI | HUB outbox API | HUB `IntegrationOutbox` | HUB Likha | Deferred — currently acks by logging only, which is **not durable handling** | **DEFERRED — do not run in production** | n/a | Must not mark events delivered without real processing |
| `app/api/test-leads/route.ts` | Test scaffolding | lib/agency-db | `leads` | — | delete | OBSOLETE | n/a | Test-only route; ensure excluded from prod |

## HUB-owned entities currently duplicated locally (to migrate to HUB_LIKHA_READ)

| Files | Feature | Current layer | Table | Owner | Replacement | Status |
|---|---|---|---|---|---|---|
| `app/clients/page.tsx`, `app/api/admin/clients`, `lib/db.getClients`, `app/api/test-clients` | Client roster | lib/db + lib/agency-db | `clients` | **HUB Likha** (public clients) | `ops:clients:read` (deferred) | TEMPORARY_SUPABASE |
| `app/billing/page.tsx`, `app/api/admin/billing`, `app/api/invoices/*`, `app/api/payments/webhook`, `app/admin/invoices/*`, `app/api/reports/mrr` | Billing / invoices / payments | lib/db + lib/agency-db | `billing`, `invoices` | **Ownership ambiguous** — website billing is HUB-owned; internal agency billing may be local. **Flagged for explicit decision before migration; do not improvise** (handoff §21) | TBD | TEMPORARY_SUPABASE |
| `app/contract/*`, `app/contracts/*`, `app/api/contract*`, `lib/contract-service.ts`, `app/admin/contracts/*` | Contracts + public signing | lib/agency-db (service role) | `contracts` | Same ambiguity as billing (public lifecycle ⇒ HUB) | TBD | TEMPORARY_SUPABASE |
| `app/proposal/*`, `app/api/proposal/*` | Proposals | lib/supabase | `proposals` | HUB Likha owns public proposals | `ops:*` read (deferred) | TEMPORARY_SUPABASE |
| `app/audit/*`, `app/api/audit/*` | Website audits | lib/supabase | `audits` | **HUB Likha** | `ops:audits:read` (deferred) | TEMPORARY_SUPABASE |
| `app/requests/page.tsx`, `app/api/admin/requests`, `app/api/client/requests`, `app/api/test-requests` | Client requests | lib/db | `client_requests`/`requests` | HUB Likha (customer-facing) | deferred | TEMPORARY_SUPABASE |
| `app/client/*` (portal), `app/api/client/*` | Client portal auth/views | lib/supabase | various | HUB Likha (customer-facing) | portal belongs on HUB, not LikhaOps — candidate OBSOLETE here | TEMPORARY_SUPABASE |

## LikhaOps-owned operational features (target: local Prisma baseline)

| Files | Feature | Current layer | Table | Status |
|---|---|---|---|---|
| `app/tasks/page.tsx` + actions | Internal tasks | lib/db | `tasks` | TEMPORARY_SUPABASE → LIKHAOPS_LOCAL (Prisma `Task`) |
| `app/provisioning/page.tsx`, `app/api/admin/provisioning`, `app/api/health/provisioning`, `app/api/test-provisioning` | Provisioning runs | lib/db | `provisioning_runs` | TEMPORARY_SUPABASE → LIKHAOPS_LOCAL (`ProvisioningRun`) |
| `app/deployment-checklist/*`, `app/api/deployment-checklist` | Deployment checklists | lib/db + agency-db | `deployment_checklist` | TEMPORARY_SUPABASE → LIKHAOPS_LOCAL (`DeploymentChecklist`) |
| `app/content/page.tsx`, `app/api/export/content` | Content outputs | lib/db | `content_outputs` | TEMPORARY_SUPABASE → LIKHAOPS_LOCAL |
| `app/assets/page.tsx`, `app/api/client/assets` | Asset tracker | lib/db | `client_assets`/`assets` | TEMPORARY_SUPABASE → LIKHAOPS_LOCAL |
| `app/domains/page.tsx` | Domain tracker | lib/db | `domains` | TEMPORARY_SUPABASE → LIKHAOPS_LOCAL |
| `app/maintenance/page.tsx` | Maintenance log | lib/db | `maintenance` | TEMPORARY_SUPABASE → LIKHAOPS_LOCAL |
| `app/audit-logs/page.tsx`, `app/api/admin/audit-logs`, `app/api/system/log-auth-event`, `lib/server/system-event-logger.ts` | Local audit log | lib/db/supabase | `audit_logs` | TEMPORARY_SUPABASE → LIKHAOPS_LOCAL (`AuditLog`) |
| `app/reports/page.tsx`, `app/api/report/export`, `app/api/test-reports`, `lib/report.ts` | Operational reports | lib/db | `report_runs` | TEMPORARY_SUPABASE → LIKHAOPS_LOCAL |
| `app/admin/system-health`, `app/admin/webhooks` | System health views | lib/supabase | various | TEMPORARY_SUPABASE |
| `app/login/*`, `proxy.ts`, `lib/auth*`, `components/AuthButtons.tsx` | Local operator auth | Supabase auth | auth schema | LIKHAOPS_LOCAL concern; replacement decision deferred (anti-scope: do not replace auth in this slice) |
| `lib/onboarding.ts`, `app/api/admin/onboarding`, `app/api/admin/client-invites` | Onboarding/invites | lib/agency-db | various | TEMPORARY_SUPABASE, ownership review pending |

## Dead / test scaffolding (OBSOLETE — retire when Supabase layer shrinks)

`lib/ephemeral-store.ts`, `lib/test-leads-store.ts`, `lib/seed-data.ts`
(only reachable via `NEXT_PUBLIC_USE_SEED_DATA`, already blocked in
production-like envs; the Leads page no longer consults it at all),
`app/api/test-{leads,clients,billing,requests,reports,provisioning,monitoring,onboarding}`.

## Consolidation rules (from handoff §11)

1. New HUB-owned reads go through `lib/hub-likha/` only.
2. New local persistence goes through `lib/prisma.ts` only.
3. `lib/db.ts`, `lib/agency-db.ts`, `lib/supabase*` must not gain new
   consumers; retire each only when every consumer above is re-homed and
   tested.
4. No layer removal until its rows in this matrix are all MIGRATED or
   OBSOLETE-deleted.
