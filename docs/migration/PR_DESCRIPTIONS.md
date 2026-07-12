# Prepared PR descriptions — HUB Likha ↔ LikhaOps Leads integration

These are the ready-to-paste PR bodies for the four stacked PRs. Merge
order and rationale: `docs/architecture/STACKED_BRANCH_DEPENDENCY_AUDIT.md`
in each repository. CI note: GitHub Actions is currently unavailable
(billing); CI must be reported honestly as "not run", with the local and
staging evidence below attached. Do not label CI as passed.

---

## deployhubph PR A — `feat/phase1b-outbox-acceptance` → `main`

**Title:** feat: transactional integration outbox (Phase 1B acceptance)

Pre-existing branch with recorded acceptance evidence
(`docs/phase1-outbox-status.md`, commits 6823123/9811aeb). Re-validated
2026-07-13 as part of the private-API evidence runs: full suite green,
outbox real-PostgreSQL tests 16/16 passing against a disposable PG 16
acceptance database. Review independently of the private API PR; this
merge unblocks it.

## deployhubph PR B — `feat/likhaops-private-api-v1` → `feat/phase1b-outbox-acceptance`

**Title:** feat: add private signed Leads API for LikhaOps

- Ownership decision: `docs/architecture/HUB_LIKHA_LIKHAOPS_BOUNDARY.md`
- Threat model: `docs/security/LIKHAOPS_INTEGRATION_THREAT_MODEL.md`
- Line-by-line review: `docs/security/LEADS_PRIVATE_API_SECURITY_REVIEW.md`
- Private network requirement: `docs/integration/LIKHAOPS_PRIVATE_NETWORK_SETUP.md`
- DB migration: additive-only `20260712000000_add_integration_client_identity`
  (IntegrationClient + IntegrationRequestNonce; no plaintext secrets)
- HMAC protocol + replay protection + scopes + rate limiting + Leads DTO:
  `docs/integration/LIKHAOPS_API_V1.md`
- Real PostgreSQL evidence: 373 tests passed / 0 skipped incl. 13
  identity/replay scenarios (concurrent replay: exactly 1 of 8 accepted)
  and 16 outbox PG tests, against `hub_likha_private_api_acceptance_test`
  (PostgreSQL 16.14; `prisma migrate deploy` clean; schema inspected)
- Rollback: `docs/runbooks/LIKHAOPS_INTEGRATION_ROLLBACK.md`
- Staging evidence: PENDING (staging deploy is gated on VPS access;
  do not merge until attached)
- Non-scope: no write-back, no quotes/clients/projects/audits endpoints,
  no CRUD API, no DB exposure, no LikhaOps VPS deployment, no auth changes

**Merge after PR A**, retargeted to `main` (fast-forward-clean descendant;
no rebase needed). Re-run the full suite after retarget.

---

## agency-ops-suite PR A — `feat/likhaops-prisma-baseline` → `main`

**Title:** feat: Prisma baseline schema and workspace tooling

Pre-existing branch: Prisma baseline mapping of the existing Supabase
schema plus prisma.config.ts, scripts, and deps. Applies no database
migration anywhere. Re-validated 2026-07-13: prisma generate, typecheck,
build, smoke, and hygiene (incl. `/api/health/schema`) all green on the
stacked branch. Review on its own merits; the live-data client branch's
evidence scripts depend on it (see STACKED_BRANCH_DEPENDENCY_AUDIT.md).

## agency-ops-suite PR B — `feat/hub-likha-live-data-client` → `feat/likhaops-prisma-baseline`

**Title:** feat: display live HUB Likha Leads through private API

- Server-only client (`src/lib/hub-likha/`), HMAC signing per the v1
  canonical contract, fresh nonce per retry, bounded retries, 10 s timeout
- No browser secret: config module throws in browser context;
  `check:bundle-secrets` scans `.next/static` post-build — clean
- Live Leads repository + read-only Leads page with explicit
  loading/empty/unavailable/auth-failure/scope-denied/rate-limited/
  invalid-contract states; manual refresh; **no seed fallback; no local
  writable Lead duplicate** (old tracker removed from the page)
- Local runtime hardening: `next start -H 127.0.0.1`, operational launcher
  (`scripts/start-likhaops.ps1`) loading secrets from outside OneDrive,
  refuses DEV_AUTH_BYPASS (`docs/security/LOCAL_SECRET_STORAGE.md`)
- Evidence: npm ci / prisma:generate / typecheck / build /
  test:hub-client (17) / check:bundle-secrets / test:smoke / hygiene:check
  — all exit 0
- Staging evidence: PENDING (gated on VPS/staging access; do not merge
  until attached)

**Merge after PR A**, retargeted to `main`.
