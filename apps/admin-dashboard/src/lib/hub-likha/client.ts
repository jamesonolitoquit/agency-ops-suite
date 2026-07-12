import type { ZodType } from "zod";
import { getHubLikhaConfig } from "./config";
import { signRequest } from "./signer";
import { HubLikhaError, toHubLikhaError } from "./errors";
import { HubErrorEnvelopeSchema } from "./schemas";

/**
 * Server-only HTTP client for the HUB Likha internal API.
 *
 * - Explicit 10 s timeout for interactive reads.
 * - GET retries: max 2, exponential delay with jitter, only on network
 *   failure / timeout / 502 / 503 / 504. 4xx never retries.
 * - Each attempt is re-signed (fresh timestamp + nonce — nonces are
 *   single-use server-side, so a retry must never reuse one).
 * - Every response body is Zod-parsed; mismatches become invalid_contract.
 */

export const DEFAULT_TIMEOUT_MS = 10_000;
export const MAX_GET_RETRIES = 2;
const RETRYABLE_STATUSES = new Set([502, 503, 504]);
const RETRY_BASE_DELAY_MS = 300;

export interface HubGetOptions {
  query?: Record<string, string | number | undefined>;
  timeoutMs?: number;
  /** Injectable for tests. */
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
}

export interface HubGetResult<T> {
  data: T;
  requestId: string;
}

const defaultSleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export async function hubGet<T>(
  path: string,
  schema: ZodType<T>,
  options: HubGetOptions = {}
): Promise<HubGetResult<T>> {
  const configResult = getHubLikhaConfig();
  if (!configResult.ok) {
    throw new HubLikhaError(
      "not_configured",
      `HUB Likha integration is not configured (missing: ${configResult.missing.join(", ")}).`
    );
  }
  const { baseUrl, keyId, secret } = configResult.config;

  const url = new URL(`${baseUrl}${path}`);
  for (const [key, value] of Object.entries(options.query ?? {})) {
    if (value !== undefined) url.searchParams.set(key, String(value));
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const sleep = options.sleep ?? defaultSleep;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  let lastError: HubLikhaError | null = null;

  for (let attempt = 0; attempt <= MAX_GET_RETRIES; attempt++) {
    if (attempt > 0) {
      const jitter = Math.random() * 100;
      await sleep(RETRY_BASE_DELAY_MS * 2 ** (attempt - 1) + jitter);
    }

    // Fresh signature per attempt: new timestamp, new single-use nonce.
    const { headers, requestId } = signRequest({
      method: "GET",
      url,
      body: "",
      keyId,
      secret,
    });

    let response: Response;
    try {
      response = await fetchImpl(url.toString(), {
        method: "GET",
        headers,
        cache: "no-store",
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (err) {
      lastError = toHubLikhaError(err);
      continue; // network failure / timeout → retryable
    }

    if (response.ok) {
      let json: unknown;
      try {
        json = await response.json();
      } catch {
        throw new HubLikhaError(
          "invalid_contract",
          "HUB Likha returned a non-JSON response.",
          { status: response.status, requestId }
        );
      }
      const parsed = schema.safeParse(json);
      if (!parsed.success) {
        throw new HubLikhaError(
          "invalid_contract",
          "HUB Likha response did not match the v1 contract.",
          { status: response.status, requestId }
        );
      }
      return { data: parsed.data, requestId };
    }

    const failure = await mapErrorResponse(response, requestId);
    if (RETRYABLE_STATUSES.has(response.status)) {
      lastError = failure;
      continue;
    }
    throw failure;
  }

  throw (
    lastError ??
    new HubLikhaError("unavailable", "HUB Likha could not be reached.")
  );
}

async function mapErrorResponse(
  response: Response,
  requestId: string
): Promise<HubLikhaError> {
  let serverRequestId: string | null = null;
  try {
    const body = HubErrorEnvelopeSchema.safeParse(await response.json());
    if (body.success) serverRequestId = body.data.error.requestId ?? null;
  } catch {
    // Error body unreadable — status alone determines the kind.
  }
  const opts = { status: response.status, requestId: serverRequestId ?? requestId };

  switch (response.status) {
    case 400:
      return new HubLikhaError("invalid_request", "HUB Likha rejected the request parameters.", opts);
    case 401:
      return new HubLikhaError("auth_failed", "HUB Likha rejected the integration credentials.", opts);
    case 403:
      return new HubLikhaError("scope_denied", "The integration key lacks the required scope.", opts);
    case 404:
      return new HubLikhaError("not_found", "The requested HUB Likha record does not exist.", opts);
    case 429:
      return new HubLikhaError("rate_limited", "HUB Likha rate limit reached. Retry later.", opts);
    default:
      return new HubLikhaError("unavailable", `HUB Likha responded with status ${response.status}.`, opts);
  }
}
