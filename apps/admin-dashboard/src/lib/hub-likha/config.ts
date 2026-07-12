/**
 * HUB Likha integration configuration — the ONLY module allowed to read the
 * base URL and signing secret. Server-side only: importing this from
 * browser-bundled code throws immediately.
 *
 * Environment (server-only, never NEXT_PUBLIC_, never committed, never
 * stored under OneDrive — see docs/security/LOCAL_SECRET_STORAGE.md and
 * scripts/start-likhaops.ps1):
 *   HUB_LIKHA_INTERNAL_BASE_URL      e.g. https://hub-likha-vps.<tailnet>.ts.net:8443
 *   HUB_LIKHA_INTEGRATION_KEY_ID     e.g. likhaops-local-primary
 *   HUB_LIKHA_INTEGRATION_HMAC_SECRET  provisioned via HUB's manage-integration-client
 */

if (typeof window !== "undefined") {
  throw new Error("hub-likha/config must never be imported into browser code.");
}

export interface HubLikhaConfig {
  baseUrl: string;
  keyId: string;
  secret: string;
}

const ALLOWED_PROTOCOLS = new Set(["https:", "http:"]);

export type ConfigResult =
  | { ok: true; config: HubLikhaConfig }
  | { ok: false; missing: string[] };

/**
 * Reads and validates the integration env. Returns a structured result so
 * callers can render an explicit "not configured" UI state instead of
 * crashing or silently falling back to seed data.
 */
export function getHubLikhaConfig(): ConfigResult {
  const baseUrl = process.env.HUB_LIKHA_INTERNAL_BASE_URL?.trim() ?? "";
  const keyId = process.env.HUB_LIKHA_INTEGRATION_KEY_ID?.trim() ?? "";
  const secret = process.env.HUB_LIKHA_INTEGRATION_HMAC_SECRET ?? "";

  const missing: string[] = [];
  if (!baseUrl) missing.push("HUB_LIKHA_INTERNAL_BASE_URL");
  if (!keyId) missing.push("HUB_LIKHA_INTEGRATION_KEY_ID");
  if (!secret) missing.push("HUB_LIKHA_INTEGRATION_HMAC_SECRET");
  if (missing.length > 0) return { ok: false, missing };

  let parsed: URL;
  try {
    parsed = new URL(baseUrl);
  } catch {
    return { ok: false, missing: ["HUB_LIKHA_INTERNAL_BASE_URL (not a valid URL)"] };
  }
  if (!ALLOWED_PROTOCOLS.has(parsed.protocol)) {
    return { ok: false, missing: ["HUB_LIKHA_INTERNAL_BASE_URL (must be http/https)"] };
  }

  // The base URL comes exclusively from local env — never from request data
  // (SSRF guard, threat model T17).
  return {
    ok: true,
    config: { baseUrl: baseUrl.replace(/\/+$/, ""), keyId, secret },
  };
}

export function isHubLikhaConfigured(): boolean {
  return getHubLikhaConfig().ok;
}
