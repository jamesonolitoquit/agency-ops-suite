/**
 * Live local end-to-end probe against a running HUB Likha instance.
 *
 * Exercises the REAL wire path (signer → HTTP → HMAC verifier → PostgreSQL
 * → DTO) plus the adversarial cases that only a live server can prove:
 * unsigned 401, replay 401, wrong-scope 403, oversized-limit 400,
 * method 405, no-store headers.
 *
 * Usage (server-side only; secrets from env, never committed):
 *   $env:HUB_LIKHA_INTERNAL_BASE_URL="http://127.0.0.1:3005"
 *   $env:HUB_LIKHA_INTEGRATION_KEY_ID="likhaops-local-e2e"
 *   $env:HUB_LIKHA_INTEGRATION_HMAC_SECRET="<from provisioning output>"
 *   $env:HUB_E2E_WRONG_SCOPE_KEY_ID / _SECRET   (optional, for the 403 case)
 *   npx tsx scripts/hub-live-e2e.ts
 *
 * Exits non-zero if any check fails.
 */

import { signRequest } from "../src/lib/hub-likha/signer";
import { listHubLeads } from "../src/lib/hub-likha/leads.repository";

const BASE = process.env.HUB_LIKHA_INTERNAL_BASE_URL ?? "";
const KEY_ID = process.env.HUB_LIKHA_INTEGRATION_KEY_ID ?? "";
const SECRET = process.env.HUB_LIKHA_INTEGRATION_HMAC_SECRET ?? "";

if (!BASE || !KEY_ID || !SECRET) {
  console.error("Missing HUB_LIKHA_INTERNAL_BASE_URL / _INTEGRATION_KEY_ID / _INTEGRATION_HMAC_SECRET");
  process.exit(2);
}

let failures = 0;
function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
}

async function signedFetch(
  path: string,
  opts: { keyId?: string; secret?: string; reuse?: { headers: Record<string, string> }; method?: string } = {}
) {
  const url = new URL(`${BASE}${path}`);
  const method = opts.method ?? "GET";
  const headers =
    opts.reuse?.headers ??
    signRequest({
      method,
      url,
      body: "",
      keyId: opts.keyId ?? KEY_ID,
      secret: opts.secret ?? SECRET,
    }).headers;
  const res = await fetch(url.toString(), {
    method,
    headers,
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  return { res, headers };
}

async function main() {
  // 1. Valid signed request → 200 with envelope + no-store headers
  const ok = await signedFetch("/api/internal/ops/v1/leads?limit=5");
  check("valid signed request → 200", ok.res.status === 200, `status=${ok.res.status}`);
  check(
    "response uses no-store",
    ok.res.headers.get("cache-control") === "no-store, private" &&
      ok.res.headers.get("x-content-type-options") === "nosniff"
  );
  const body = ok.res.status === 200 ? await ok.res.json() : null;
  check("envelope has data/page/meta", !!body && "data" in body && "page" in body && "meta" in body);

  // 2. Replay: identical headers again → 401
  const replay = await signedFetch("/api/internal/ops/v1/leads?limit=5", { reuse: { headers: ok.headers } });
  check("replayed request → 401", replay.res.status === 401, `status=${replay.res.status}`);

  // 3. Unsigned → 401 with JSON envelope
  const unsigned = await fetch(`${BASE}/api/internal/ops/v1/leads`, { signal: AbortSignal.timeout(10_000) });
  const unsignedBody = await unsigned.json().catch(() => null);
  check(
    "unsigned request → 401 JSON envelope",
    unsigned.status === 401 && unsignedBody?.error?.code === "INTEGRATION_AUTH_INVALID",
    `status=${unsigned.status}`
  );

  // 4. Tampered query after signing → 401
  const tamper = signRequest({
    method: "GET",
    url: new URL(`${BASE}/api/internal/ops/v1/leads?limit=5`),
    body: "",
    keyId: KEY_ID,
    secret: SECRET,
  });
  const tampered = await fetch(`${BASE}/api/internal/ops/v1/leads?limit=50`, {
    headers: tamper.headers,
    signal: AbortSignal.timeout(10_000),
  });
  check("query tampered after signing → 401", tampered.status === 401, `status=${tampered.status}`);

  // 5. Oversized limit → 400
  const oversized = await signedFetch("/api/internal/ops/v1/leads?limit=51");
  check("limit=51 → 400", oversized.res.status === 400, `status=${oversized.res.status}`);

  // 6. Unsupported method → 405
  const post = await signedFetch("/api/internal/ops/v1/leads", { method: "POST" });
  check("POST → 405", post.res.status === 405, `status=${post.res.status}`);

  // 7. Wrong scope → 403 (only when a wrong-scope key is provided)
  const wsKey = process.env.HUB_E2E_WRONG_SCOPE_KEY_ID;
  const wsSecret = process.env.HUB_E2E_WRONG_SCOPE_SECRET;
  if (wsKey && wsSecret) {
    const ws = await signedFetch("/api/internal/ops/v1/leads", { keyId: wsKey, secret: wsSecret });
    check("wrong scope → 403", ws.res.status === 403, `status=${ws.res.status}`);
  } else {
    console.log("SKIP  wrong scope → 403 (no HUB_E2E_WRONG_SCOPE_* provided)");
  }

  // 8. Repository path: Zod-parsed DTO through the production client code
  const repo = await listHubLeads({ limit: 5 });
  check("repository returns Zod-parsed leads", Array.isArray(repo.items), `items=${repo.items.length}`);
  const marked = repo.items.find((l) => l.email.startsWith("likhaops-e2e-"));
  check("synthetic E2E lead visible via repository", !!marked, marked ? marked.email : "not found");

  console.log(failures === 0 ? "\nE2E RESULT: PASS" : `\nE2E RESULT: FAIL (${failures})`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error("E2E aborted:", err instanceof Error ? err.message : err);
  process.exit(1);
});
