# Stacked Branch Dependency Audit — agency-ops-suite (LikhaOps)

Date: 2026-07-13. Companion audit for HUB Likha:
`deployhubph/docs/architecture/STACKED_BRANCH_DEPENDENCY_AUDIT.md`.

## Chain

```text
main (6586753, origin/main)
  └── feat/likhaops-prisma-baseline (78e452c, pushed)     ← 5 commits ahead of main
        └── feat/hub-likha-live-data-client (e040a57)      ← 4 commits ahead of baseline
```

- Base SHA of client branch: 78e452c (= baseline tip)
- Head SHA: e040a57
- Backup branches: `backup/hub-likha-live-data-client-20260713`,
  pre-existing `backup/likhaops-prisma-baseline-v1`
- `main...baseline` divergence: **none** — baseline is strictly ahead
  (fast-forwardable).

## Is the baseline dependency real?

Yes, at build/tooling level (not at Leads-page runtime):

| Inherited artifact | Used by client branch | Kind |
|---|---|---|
| `package.json` scripts `prisma:generate`, `typecheck` (runs generate), `hygiene:check` | Required acceptance-evidence commands exist only on baseline | hard (build/evidence) |
| `prisma/schema.prisma` + `prisma.config.ts` + generated-client path | `prebuild` runs `prisma generate`; `src/lib/prisma.ts` imports the generated client; `/api/health/schema` (exercised by hygiene:check) uses it | hard (build + health check) |
| devDeps (`prisma`, `dotenv`, etc.) and `.gitignore` for tsbuildinfo | build hygiene | soft |

The Leads page itself (`src/lib/hub-likha/` + `src/app/leads/`) does **not**
read the local Prisma client — its runtime dependency is only on env config
and `zod`. But the branch cannot pass its own evidence commands without the
baseline, so the stack is genuine.

## Migration-risk assessment

The Prisma baseline is a **mapping of the existing Supabase schema** —
merging it merges schema *files* and scripts; it applies **no database
migration anywhere** (no `prisma migrate deploy` is wired into CI or deploy
for this repo). The "accidentally merging an unaccepted migration" risk is
therefore limited to accepting the baseline *code*, not mutating any
database. Local evidence on the stacked branch is green end-to-end
(generate, typecheck, build, smoke, hygiene incl. `/api/health/schema`
against the local database).

## Inherited commit classification (main..baseline)

| SHA | Subject | Classification |
|---|---|---|
| 84d3174 | docs(migration): corrected schema inventory | related docs |
| 72f7c0a | feat(prisma): baseline schema with native type mappings | required |
| 9a5734d | chore(prisma): prisma.config.ts, scripts, deps, gitignore | required |
| f1dd760 | fix(provisioning): template_type column fix | related fix, small |
| 78e452c | chore: remaining feature files + ignore tsbuildinfo | related chore |

No unrelated or surprise work inherited.

## CI status

GitHub Actions reported unavailable (billing). `admin-dashboard-ci.yml`
runs on PRs touching `apps/admin-dashboard/**`; report its status honestly
if it does not run. No deploy workflow triggers on push to main for this
repo's dashboard (Vercel usage is documented but gated).

## Recommended strategy

1. Open PR A: `feat/likhaops-prisma-baseline` → `main`.
2. Open PR B: `feat/hub-likha-live-data-client` →
   `feat/likhaops-prisma-baseline` (stacked; shows only the 4 client commits).
3. Review and merge PR A first (accepting the baseline explicitly, on its
   own merits), then retarget/merge PR B — fast-forward-clean, no rebase,
   no history rewrite.
4. Re-run `npm ci` + typecheck + build + test:hub-client +
   check:bundle-secrets + smoke + hygiene after each merge.

Cherry-picking the client commits onto clean main is possible only by also
carrying the baseline's scripts/config — which is the baseline. Not
recommended.

## Rollback impact

Reverting the client merge leaves the baseline intact. Reverting the
baseline after the client merges would break the client branch's build
scripts — review the baseline first and independently.
