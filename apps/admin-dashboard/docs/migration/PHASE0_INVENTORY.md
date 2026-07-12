# Phase 0 — Supabase Dependency Inventory

**Date:** 2026-07-10
**Status:** Complete ✅
**Source classification:** EMPTY / SEED-ONLY (likley — no real clients have entered LikhaOps)

---

## 1. Supabase Package Imports

| File | Package | Import | Type |
|------|---------|--------|------|
| `src/lib/supabase/browser.ts` | `@supabase/ssr` | `createBrowserClient` | Auth (browser) |
| `src/lib/supabase/server.ts` | `@supabase/ssr` | `createServerClient` | Auth (server) |
| `src/lib/supabase/middleware.ts` | `@supabase/ssr` | `createServerClient` | Auth (cookie middleware) |
| `src/lib/supabase/service.ts` | `@supabase/supabase-js` | `createClient` | Service-role (admin) |
| `src/lib/supabase.ts` | `@supabase/supabase-js` | `createClient` | Service-role (legacy singleton) |
| `src/lib/auth.ts` | `@supabase/supabase-js` | `createClient` | Auth (JWT verify) |
| `src/lib/auth-context.tsx` | `@supabase/supabase-js` | `User` type | Auth (browser) |
| `src/lib/audit-service.ts` | `@supabase/supabase-js` | `createClient` | Service-role |
| `src/lib/migrations.ts` | `@supabase/supabase-js` | `createClient` | Service-role |
| `src/lib/proposal-service.ts` | `@supabase/supabase-js` | `createClient` | Service-role |
| `src/app/api/admin/setup-migrations/route.ts` | `@supabase/supabase-js` | `createClient` | Service-role |
| `src/app/audit/report/[token]/page.tsx` | `@supabase/supabase-js` | `createClient` | Service-role |

## 2. Environment Variables

| Variable | Used In | Classification |
|----------|---------|----------------|
| `NEXT_PUBLIC_SUPABASE_URL` | browser.ts, server.ts, middleware.ts, service.ts, supabase.ts, audit-service.ts, migrations.ts | Public (browser-exposed) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | browser.ts, server.ts, middleware.ts, supabase.ts, auth-context.tsx | Public (browser-exposed) |
| `SUPABASE_SERVICE_ROLE_KEY` | service.ts, audit-service.ts, migrations.ts, proposal-service.ts, setup-migrations/route.ts, audit/report/[token]/page.tsx | **Server-only** |

## 3. Files Making Direct `supabase.from()` Queries (data-access layer)

These files perform direct database queries through Supabase clients and must be refactored to repositories.

| File | Tables Queried | Current Client |
|------|---------------|----------------|
| `src/lib/db.ts` | clients, billing, invoices, requests, client_requests, tasks, assets, domains, maintenance, deployment_checklists, content_outputs, provisioning_runs, backup_logs | server client |
| `src/lib/agency-db.ts` | leads (createLeadRecord, listLeads, getLead, updateLead, findLeadByEmail, updateLeadStatus) | service client |
| `src/lib/contract-service.ts` | contracts, contract_versions | service client |
| `src/lib/proposal-service.ts` | proposals | service-role client |
| `src/lib/audit-service.ts` | audit_logs | service-role client |
| `src/lib/logging.ts` | system_events, audit_logs | service client |
| `src/lib/onboarding.ts` | onboarding_records | service client |
| `src/lib/stripe-payment.ts` | stripe_payments, subscription_cache | service client |
| `src/lib/email-templates.ts` | email_templates | server client |
| `src/lib/client-auth.ts` | client_portal_users, client_portal_sessions | service client |
| `src/lib/client-actions.ts` | client_requests, client_assets | server client |

## 4. Files Using Supabase Auth Methods

| File | Method | Purpose |
|------|--------|---------|
| `src/proxy.ts` | `updateSession()` (calls supabase/middleware) | Session validation + redirect |
| `src/lib/auth-context.tsx` | `supabase.auth.getSession()`, `onAuthStateChange()` | React auth state |
| `src/lib/auth.ts` | `createClient()` with JWT secret | Server-side JWT verify |
| `src/lib/supabase/middleware.ts` | `supabase.auth.getUser()` | Cookie-based session |
| `src/app/login/page.tsx` | `supabase.auth.signInWithPassword()` | Server action login |
| `src/app/login/reset/page.tsx` | `supabase.auth.resetPasswordForEmail()` | Forgot password |
| `src/app/login/recover/page.tsx` | `supabase.auth.getSession()`, `supabase.auth.updateUser()` | Password recovery |
| `src/components/AuthButtons.tsx` | `supabase.auth.signOut()` | Logout |

## 5. Files Using Supabase in UI Components (must be refactored to use services)

| File | Supabase usage | Refactor target |
|------|---------------|-----------------|
| `src/app/login/page.tsx` | `@/lib/supabase/server` → `createClient()` → `signInWithPassword()` | Phase 4 (auth) |
| `src/app/login/reset/page.tsx` | `@/lib/supabase/browser` → `createClient()` → `resetPasswordForEmail()` | Phase 4 (auth) |
| `src/app/login/recover/page.tsx` | `@/lib/supabase/browser` → `createClient()` → `updateUser()` | Phase 4 (auth) |
| `src/app/security/page.tsx` | `@/lib/supabase/server` → `createClient()` | Phase 3 (repositories) |
| `src/app/contract/page.tsx` | `@/lib/supabase/server` → `createClient()` | Phase 3 (repositories) |
| `src/app/contract/[id]/page.tsx` | `@/lib/supabase/server` → `createClient()` | Phase 3 (repositories) |
| `src/app/audit/page.tsx` | `createClient()` via supabase.ts | Phase 3 |
| `src/app/audit/[id]/page.tsx` | `createClient()` via supabase.ts | Phase 3 |
| `src/app/audit/new/page.tsx` | `createClient()` via supabase.ts | Phase 3 |
| `src/app/proposal/page.tsx` | `createClient()` via supabase.ts | Phase 3 |
| `src/app/proposal/[id]/page.tsx` | `createClient()` via supabase.ts | Phase 3 |
| `src/app/proposal/new/page.tsx` | `createClient()` via supabase.ts | Phase 3 |
| `src/app/admin/system-health/page.tsx` | `@/lib/supabase/server` → `createClient()` | Phase 3 |
| `src/app/admin/webhooks/page.tsx` | `@/lib/supabase/server` → `createClient()` | Phase 3 |
| `src/components/AuthButtons.tsx` | `@/lib/supabase/browser` → signOut() | Phase 4 (auth) |
| `src/components/SecurityForms.tsx` | `createClient()` | Phase 4 (auth) |

## 6. API Routes Using Supabase Directly

| Route | Client Type | Tables/Feature | Phase |
|-------|-----------|----------------|-------|
| `POST /api/intake/lead` | Service | leads, audit_logs, system_events | Phase 3 (repos) |
| `GET /api/admin/audit-logs` | Service | audit_logs | Phase 3 |
| `GET /api/admin/billing` | Service | billing, invoices | Phase 3 |
| `POST /api/admin/client-invites` | Service | client_invites | Phase 3 |
| `GET/POST /api/admin/clients` | Service | clients | Phase 3 |
| `POST /api/admin/onboarding` | Service | onboarding_records | Phase 3 |
| `GET/POST /api/admin/provisioning` | Service | provisioning_runs | Phase 3 |
| `GET/POST /api/admin/requests` | Service | requests | Phase 3 |
| `POST /api/admin/setup-migrations` | Service-role | schema migrations | Remove (run once) |
| `GET /api/audit/[id]` | Service | audit_reports | Phase 3 |
| `POST /api/audit/generate` | Service | audit_reports | Phase 3 |
| `GET/POST /api/contract/[id]` | Service | contracts | Phase 3 |
| `GET /api/contract/[id]/version` | Service | contract_versions | Phase 3 |
| `POST /api/contract/generate` | Service | contracts | Phase 3 |
| `POST /api/contracts/sign/[token]` | Service | contracts (signing) | Phase 3 |
| `GET/POST /api/proposal/[id]` | Service | proposals | Phase 3 |
| `POST /api/proposal/generate` | Service | proposals | Phase 3 |
| `POST /api/system/log-auth-event` | Service | system_events | Phase 4 |
| `GET /api/test-reports` | Service | report_runs | Phase 3 |
| `GET /api/test-requests` | Service | client_requests | Phase 3 |
| `GET /api/health/schema` | Service-role | schema check | Phase 3 |

## 7. Database Schema (LikhaOps Tables)

| Table | Purpose | Records | Migration phase |
|-------|---------|---------|----------------|
| `clients` | Client records | Likely 0-1 | Phase 2 (Prisma) |
| `billing` | Billing entries | 0 | Phase 2 |
| `invoices` | Invoice records | 0 | Phase 2 |
| `contracts` | Signed/active contracts | 0 | Phase 2 |
| `leads` | Lead intake records | 0-2 | Phase 2 |
| `requests` | Admin requests | 0 | Phase 2 |
| `client_requests` | Client-submitted requests | 0 | Phase 2 |
| `tasks` | Task management | 0 | Phase 2 |
| `assets` | Client assets | 0 | Phase 2 |
| `domains` | Domain records | 0 | Phase 2 |
| `maintenance` | Maintenance records | 0 | Phase 2 |
| `content_outputs` | Content delivery | 0 | Phase 2 |
| `deployment_checklists` | Deploy prep | 0 | Phase 2 |
| `provisioning_runs` | Provisioning logs | 0-1 | Phase 2 |
| `report_runs` | Report generation | 0 | Phase 2 |
| `audit_logs` | Activity audit trail | 0-10 | Phase 2 |

**Total: 16 tables**

## 8. Supabase-Dependent Non-Package Dependencies (to remove)

| Dependency | Reason | Replacement |
|-----------|--------|-------------|
| Supabase Auth (GoTrue) | JWT login, sessions, password reset | Custom JWT (bcryptjs + jsonwebtoken) |
| Supabase SSR (`@supabase/ssr`) | Cookie-based server client | Direct cookie read + JWT verify |
| Supabase RLS | Per-table row-level security | Service-layer authorization (`RequestContext`) |
| Supabase Service Role | Admin bypass of RLS | Custom owner/admin roles in JWT |
| `updateSession()` | Proxy/middleware auth check | Direct JWT cookie validation |
| `onAuthStateChange()` | React auth state listener | Custom auth context with fetch polling |

## 9. Data Classification

**Classification: EMPTY / SEED-ONLY**

Evidence:
- No real clients have entered LikhaOps (it was renamed from Agency Ops Suite during migration)
- The `DEV_AUTH_BYPASS` pattern was used exclusively for local development
- All env.example values are placeholders (`your-project-ref.supabase.co`, `your-anon-key`)
- No `.env.local` or `.env.production` exists in the repo (secrets never configured)
- HUB Likha has been live on VPS; LikhaOps has been in development

**Recommended approach:**
1. Do NOT attempt complex Supabase data migration
2. Create the Prisma baseline via `prisma db pull` from a restored Supabase schema dump
3. Seed one LikhaOps owner account
4. Start clean with `likhaops_prod`
5. Archive the existing Supabase project for rollback

## 10. Dependency Matrix Summary

| Category | Count | Files |
|----------|-------|-------|
| Supabase package imports | 12 files | Various @supabase/ssr + @supabase/supabase-js |
| Direct supabase.from() queries | 13 files | Data access layer (db.ts, agency-db.ts, etc.) |
| Supabase Auth methods | 8 files | login, logout, session, password reset |
| UI components using Supabase | 16 files | Pages + components |
| API routes using Supabase | 22 files | All API routes |
| Service-role key usage | 6 files | Admin operations |
| Database tables | 16 tables | All LikhaOps data models |

**Total unique files affected: ~46 source files**

## 11. Removal Order (Cross-Reference)

| Phase | What gets removed | Files affected |
|-------|-------------------|----------------|
| Phase 1 | Nothing Supabase-related (outbox is HUB Likha change) | 0 LikhaOps files |
| Phase 2 | SQL schema dependency (→ Prisma) | Adds new files, existing kept |
| Phase 3 | Direct `supabase.from()` calls (→ repositories) | ~13 data files |
| Phase 4 | Supabase Auth calls (→ custom JWT auth) | ~8 auth files |
| Phase 5 | proxy.ts Supabase dependency (→ JWT cookie validation) | 1 file |
| Phase 7 | All remaining Supabase files + packages | ~12 import files + packages |
