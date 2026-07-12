# Phase 2A — Schema Inventory

> **APPLICATION MAPPING** — This Prisma schema maps to the existing Supabase `public` schema
> for read/write access via the Prisma client. It is NOT a complete DDL authority.
> Unsupported features (CHECK constraints, RLS policies, pgcrypto defaults, generated columns,
> grants, triggers) are maintained exclusively in `supabase/schema.sql`.
> Generated from introspection of the local `likhaops_prisma_acceptance` database (16 tables).

---

## Table Inventory

| # | Table Name | Prisma Model | Source | Notes |
|---|-----------|-------------|--------|-------|
| 1 | `clients` | `Client` | `supabase/schema.sql` | Root entity — 12 outgoing relations |
| 2 | `billing` | `Billing` | `supabase/schema.sql` | FK → clients |
| 3 | `invoices` | `Invoice` | `supabase/schema.sql` | FK → clients; JSON metadata |
| 4 | `contracts` | `Contract` | `supabase/schema.sql` | FK → clients; signing columns via ALTER TABLE |
| 5 | `leads` | `Lead` | `supabase/schema.sql` | Standalone — no FK |
| 6 | `requests` | `Request` | `supabase/schema.sql` | Legacy — used by `src/lib/db.ts` |
| 7 | `client_requests` | `ClientRequest` | `supabase/schema.sql` | Active — used by `agency-db.ts` |
| 8 | `tasks` | `Task` | `supabase/schema.sql` | FK → clients (nullable) |
| 9 | `assets` | `Asset` | `supabase/schema.sql` | FK → clients (nullable) |
| 10 | `domains` | `Domain` | `supabase/schema.sql` | FK → clients (nullable) |
| 11 | `maintenance` | `Maintenance` | `supabase/schema.sql` | FK → clients |
| 12 | `content_outputs` | `ContentOutput` | `supabase/schema.sql` | FK → clients (nullable) |
| 13 | `deployment_checklists` | `DeploymentChecklist` | `supabase/schema.sql` | FK → clients; 1:1 via `@unique` |
| 14 | `provisioning_runs` | `ProvisioningRun` | `supabase/schema.sql` | FK → clients (nullable); **generated column omitted** |
| 15 | `report_runs` | `ReportRun` | `supabase/schema.sql` | FK → clients (nullable); JSON snapshot |
| 16 | `audit_logs` | `AuditLog` | `supabase/schema.sql` | Standalone — indexed by entity |

---

## Column Mapping Conventions

All columns use `@map()` to preserve the exact Supabase column name:

| Prisma Convention | Supabase Column | Map Directive |
|------------------|----------------|---------------|
| `id` | `id` | `@map("id")` |
| `clientId` | `client_id` | `@map("client_id")` |
| `createdAt` | `created_at` | `@map("created_at")` |
| `updatedAt` | `updated_at` | `@map("updated_at")` |

### Type Mappings

| Supabase Type | Prisma Type | Native DB Annotation | Notes |
|--------------|-------------|---------------------|-------|
| `uuid` | `String` | `@db.Uuid` | PK convention; default via `@default(dbgenerated("gen_random_uuid()"))` |
| `text` | `String` | — | Mapped directly |
| `text CHECK (...)` | `String` | — | CHECK constraints documented in comments only |
| `boolean` | `Boolean` | — | Mapped directly |
| `integer` | `Int` | — | Mapped directly |
| `numeric(12,2)` | `Decimal` | `@db.Decimal(12, 2)` | Exact precision preserved |
| `numeric(5,2)` | `Decimal` | `@db.Decimal(5, 2)` | For `maintenance.uptime_percent` |
| `jsonb` | `Json` | — | e.g., `metadata`, `report_snapshot` |
| `timestamp with time zone` | `DateTime` | `@db.Timestamptz(6)` | All timestamptz columns annotated |
| `date` | `DateTime` | `@db.Date` | `billing.due_date`, `tasks.due_date`, `invoices.due_date`, `domains.expiry_date`, `report_runs.period_start/period_end` |

---

## Index Coverage

| Table | Indexes | Prisma Coverage |
|-------|---------|----------------|
| `clients` | `status`, `ready_for_deploy`, `created_at` | ✅ All mapped |
| `billing` | `client_id`, `due_date`, `paid` | ✅ All mapped |
| `invoices` | `client_id`, `status` | ✅ Both mapped |
| `contracts` | `client_id`, `status`, `signing_token`, `signed_at` | ✅ All mapped |
| `client_requests` | `client_id`, `status`, `created_at` | ✅ All mapped |
| `requests` | `client_id` | ✅ Mapped |
| `tasks` | `client_id` | ✅ Mapped |
| `deployment_checklists` | `client_id` | ✅ Mapped |
| `provisioning_runs` | `client_id`, `status`, `created_at` | ✅ All mapped |
| `audit_logs` | `created_at`, `entity_type` + `created_at` | ✅ Both mapped |

---

## Foreign Key Relationships

| FK | From | To | On Delete | Prisma |
|----|------|----|-----------|--------|
| `billing_client_id_fkey` | `billing` | `clients` | CASCADE | ✅ |
| `invoices_client_id_fkey` | `invoices` | `clients` | CASCADE | ✅ |
| `contracts_client_id_fkey` | `contracts` | `clients` | CASCADE | ✅ |
| `requests_client_id_fkey` | `requests` | `clients` | CASCADE | ✅ |
| `client_requests_client_id_fkey` | `client_requests` | `clients` | CASCADE | ✅ |
| `tasks_client_id_fkey` | `tasks` | `clients` | SET NULL | ✅ |
| `assets_client_id_fkey` | `assets` | `clients` | SET NULL | ✅ |
| `domains_client_id_fkey` | `domains` | `clients` | SET NULL | ✅ |
| `maintenance_client_id_fkey` | `maintenance` | `clients` | CASCADE | ✅ |
| `content_outputs_client_id_fkey` | `content_outputs` | `clients` | SET NULL | ✅ |
| `deployment_checklists_client_id_fkey` | `deployment_checklists` | `clients` | CASCADE | ✅ |
| `provisioning_runs_client_id_fkey` | `provisioning_runs` | `clients` | SET NULL | ✅ |
| `report_runs_client_id_fkey` | `report_runs` | `clients` | SET NULL | ✅ |

**All 13 FK relationships are mapped** in the Prisma schema.

---

## Constraint Notes

| Constraint | SQL Definition | Prisma Handling |
|-----------|---------------|----------------|
| `CHECK (clients.plan IN ('starter','growth','pro'))` | `text CHECK (...)` | Mapped as `String` — comment documents the constraint |
| `CHECK (clients.status IN ('active','paused','churned'))` | `text CHECK (...)` | Same — no Prisma-level enum |
| `CHECK (billing.payment_method IN ('gcash','bank'))` | `text CHECK (...)` | Same |
| `CHECK (invoices.status IN ('draft','sent','paid','overdue','canceled'))` | `text CHECK (...)` | Same |
| `CHECK (contracts.status IN ('draft','sent','signed','expired'))` | `text CHECK (...)` | Same |
| `CHECK (contracts.contract_type IN ('service','maintenance'))` | `text CHECK (...)` | Same |
| `provisioning_runs.template` | `text GENERATED ALWAYS AS ... STORED` | **OMITTED** — Prisma cannot write to generated columns |
| `deployment_checklists` unique constraint on `client_id` | `UNIQUE (client_id)` | Mapped as `@unique` on `Client` relation side |

---

## Row-Level Security (RLS) Matrix

> RLS policies exist in `supabase/schema.sql` and are active in the hosted Supabase project.
> They are **not enforced** in the local development database. Prisma has no concept of RLS.
> The `anon` and `authenticated` roles exist only in Supabase's managed PostgreSQL.

| Table | RLS Enabled | Policy Target | Notes |
|-------|------------|---------------|-------|
| All 16 tables | ✅ Yes (hosted) | `anon`, `authenticated` | Supabase-managed; ignored locally |

**Decision**: No Prisma-level RLS mapping. Application-tier auth (via Supabase Auth or custom middleware) remains the enforcement mechanism. RLS definitions are preserved in `supabase/schema.sql` as the DDL authority.

---

## Migration Diff Blockers

| Blocker | Impact | Resolution |
|---------|--------|------------|
| `anon` / `authenticated` roles don't exist locally | `supabase/seed.sql` fails | Ignore — Supabase-only |
| `auth` schema required by migration 001/002 | Migrations 1-2 skipped | Documented; not applied |
| `template` stored generated column | Cannot write via Prisma | Column omitted from model; app uses `template_type` |
| RLS policies can't be replicated | No local enforcement | Application-tier auth required later |

---

## Unsupported Features (DDL Authority: `supabase/schema.sql`)

These PostgreSQL features exist in the database schema but have **no Prisma equivalent**.
They must be managed directly via SQL — either through `supabase/schema.sql` or
via `prisma db execute` for any future migrations.

| Feature | Details | Affected Tables |
|---------|---------|----------------|
| **CHECK constraints** | `IN (...)` constraints on `plan`, `status`, `payment_method`, `contract_type`, etc. | clients, billing, invoices, contracts, leads, requests, tasks, assets, domains |
| **Row-Level Security** | Policies for `anon` / `authenticated` roles | All 16 tables |
| **Stored generated columns** | `provisioning_runs.template` derived from `template_type` | provisioning_runs |
| **`pgcrypto` extension** | `gen_random_uuid()` used as PK default | All tables (via column defaults) |
| **Grants / Privileges** | `GRANT USAGE`, `GRANT ALL` to application roles | All tables |
| **Triggers** | Any `CREATE TRIGGER` statements | None currently, but would be missed |
| **Custom schemas** | `auth` schema (Supabase-managed) | auth.users, etc. |

> **Why Prisma can't express these**: Prisma's type system has no concept of CHECK
> constraints, RLS policies, or stored generated columns. The Prisma schema is an
> **application mapping layer** — it is not a DDL replacement. All schema-altering
> operations must maintain `supabase/schema.sql` as the source of truth for DDL.

---

## Audit: Generated Columns

| Column | Type | Expression | Read via Prisma? | Write via Prisma? | Risk |
|--------|------|------------|-----------------|------------------|------|
| `provisioning_runs.template` | `text` (stored) | `template_type` | ✅ Yes (if added to model) | ❌ No — PostgreSQL rejects writes | Application must use `template_type` |

**Status**: `provisioning_runs.template` is omitted from the Prisma model. The application
`src/lib/supabase.ts` was fixed (Finding #9) to write `template_type: data.template`
instead of `template: data.template`.

---

## Mapping Decisions Log

1. **Preserve all table names** via `@@map()` — no renaming.
2. **Preserve all column names** via `@map()` — no renaming except camelCase in Prisma.
3. **All IDs use `@default(dbgenerated("gen_random_uuid()")) @db.Uuid`** — matches the actual database default (`gen_random_uuid()` from `pgcrypto`) with native UUID columns.
4. **Decimal for monetary amounts** — `@db.Decimal(12, 2)` on all `numeric(12,2)` columns.
5. **Json for jsonb columns** — `metadata`, `report_snapshot` use `Json` type.
6. **Generated column omitted** — `provisioning_runs.template` skipped; app uses `template_type`.
7. **No `@updatedAt`** — All `updated_at` columns use `@default(now())` instead of `@updatedAt` to avoid Prisma runtime behavior (which would override the value on every update). The columns remain TIMESTAMPTZ(6) with application-managed writes.
8. **Nullable FKs use `SetNull`** — `tasks`, `assets`, `domains`, `content_outputs`, `provisioning_runs`, `report_runs`.
9. **Non-nullable FKs use `Cascade`** — `billing`, `invoices`, `contracts`, `requests`, `client_requests`, `maintenance`, `deployment_checklists`.
10. **Leads and AuditLogs are standalone** — no outgoing FK relations.
11. **Client has all 12 relations** — comprehensive relation mapping on root entity.
12. **Index names use `map:`** — All indexes declared with explicit `map:` entries matching existing DB index names where they exist.
