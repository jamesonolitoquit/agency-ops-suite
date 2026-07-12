/**
 * Normalized error taxonomy for the HUB Likha integration. Every failure a
 * page can encounter maps to one of these kinds so the UI renders an
 * explicit state (no silent fallbacks). Secrets are never attached to
 * thrown errors.
 */

export type HubLikhaErrorKind =
  | "not_configured" // integration env vars absent on this workstation
  | "unavailable" // network failure, timeout, or 5xx after retries
  | "auth_failed" // 401 — key missing/revoked/invalid signature
  | "scope_denied" // 403 — key lacks the required scope
  | "rate_limited" // 429
  | "not_found" // 404 on a detail fetch
  | "invalid_contract" // response did not match the v1 Zod contract
  | "invalid_request"; // 400 — client sent something the API rejected

export class HubLikhaError extends Error {
  readonly kind: HubLikhaErrorKind;
  readonly status: number | null;
  readonly requestId: string | null;

  constructor(
    kind: HubLikhaErrorKind,
    message: string,
    options: { status?: number | null; requestId?: string | null } = {}
  ) {
    super(message);
    this.name = "HubLikhaError";
    this.kind = kind;
    this.status = options.status ?? null;
    this.requestId = options.requestId ?? null;
  }
}

export function toHubLikhaError(err: unknown): HubLikhaError {
  if (err instanceof HubLikhaError) return err;
  if (err instanceof Error && err.name === "AbortError") {
    return new HubLikhaError("unavailable", "HUB Likha request timed out.");
  }
  return new HubLikhaError("unavailable", "HUB Likha could not be reached.");
}
