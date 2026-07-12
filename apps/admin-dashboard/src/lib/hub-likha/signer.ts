import { createHash, createHmac, randomBytes, randomUUID } from "node:crypto";

/**
 * HMAC-SHA256 request signer for the HUB Likha internal API.
 * Mirrors the canonical signing spec in
 * deployhubph/docs/integration/LIKHAOPS_API_V1.md — the verifier lives in
 * deployhubph/lib/integration/ops-auth.ts. Keep both sides in sync; the
 * contract is versioned (v1).
 */

export const HEADER_KEY_ID = "X-LikhaOps-Key-Id";
export const HEADER_TIMESTAMP = "X-LikhaOps-Timestamp";
export const HEADER_NONCE = "X-LikhaOps-Nonce";
export const HEADER_CONTENT_SHA256 = "X-LikhaOps-Content-SHA256";
export const HEADER_SIGNATURE = "X-LikhaOps-Signature";
export const HEADER_REQUEST_ID = "X-Request-Id";

export function sha256Hex(input: string): string {
  return createHash("sha256").update(input, "utf8").digest("hex");
}

/** Sort query pairs by key then value; encodeURIComponent both sides. */
export function canonicalQuery(searchParams: URLSearchParams): string {
  const pairs: Array<[string, string]> = [];
  searchParams.forEach((value, key) => pairs.push([key, value]));
  pairs.sort(([ak, av], [bk, bv]) =>
    ak < bk ? -1 : ak > bk ? 1 : av < bv ? -1 : av > bv ? 1 : 0
  );
  return pairs
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join("&");
}

export function buildCanonicalInput(parts: {
  method: string;
  path: string;
  query: string;
  timestamp: string;
  nonce: string;
  bodySha256: string;
}): string {
  return [
    parts.method.toUpperCase(),
    parts.path,
    parts.query,
    parts.timestamp,
    parts.nonce,
    parts.bodySha256,
  ].join("\n");
}

export function computeSignature(secret: string, canonicalInput: string): string {
  return createHmac("sha256", secret)
    .update(canonicalInput, "utf8")
    .digest("base64url");
}

export interface SignRequestInput {
  method: string;
  url: URL;
  body: string;
  keyId: string;
  secret: string;
  /** Injectable for tests. */
  now?: () => Date;
  nonce?: string;
  requestId?: string;
}

export interface SignedHeaders {
  headers: Record<string, string>;
  requestId: string;
}

export function signRequest(input: SignRequestInput): SignedHeaders {
  const timestamp = (input.now ?? (() => new Date()))().toISOString();
  const nonce = input.nonce ?? randomBytes(24).toString("base64url");
  const requestId = input.requestId ?? randomUUID();
  const bodySha256 = sha256Hex(input.body);

  const canonicalInput = buildCanonicalInput({
    method: input.method,
    path: input.url.pathname,
    query: canonicalQuery(input.url.searchParams),
    timestamp,
    nonce,
    bodySha256,
  });

  return {
    requestId,
    headers: {
      [HEADER_KEY_ID]: input.keyId,
      [HEADER_TIMESTAMP]: timestamp,
      [HEADER_NONCE]: nonce,
      [HEADER_CONTENT_SHA256]: bodySha256,
      [HEADER_SIGNATURE]: computeSignature(input.secret, canonicalInput),
      [HEADER_REQUEST_ID]: requestId,
    },
  };
}
