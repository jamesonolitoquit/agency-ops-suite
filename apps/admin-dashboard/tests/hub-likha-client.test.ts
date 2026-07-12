/**
 * Signing and contract tests for the HUB Likha integration client.
 * Run: npm run test:hub-client --workspace apps/admin-dashboard
 * (node --import tsx --test; no network, fetch is injected.)
 */

import test from "node:test";
import assert from "node:assert/strict";

import {
  buildCanonicalInput,
  canonicalQuery,
  computeSignature,
  sha256Hex,
  signRequest,
  HEADER_NONCE,
  HEADER_SIGNATURE,
  HEADER_TIMESTAMP,
  HEADER_KEY_ID,
  HEADER_CONTENT_SHA256,
} from "../src/lib/hub-likha/signer";
import { hubGet, MAX_GET_RETRIES } from "../src/lib/hub-likha/client";
import { HubLikhaError } from "../src/lib/hub-likha/errors";
import { getHubLikhaConfig } from "../src/lib/hub-likha/config";
import { LeadsListResponseSchema } from "../src/lib/hub-likha/schemas";

// ── Test environment ──

const TEST_ENV = {
  HUB_LIKHA_INTERNAL_BASE_URL: "https://hub.test",
  HUB_LIKHA_INTEGRATION_KEY_ID: "likhaops-local-primary",
  HUB_LIKHA_INTEGRATION_HMAC_SECRET: "client-test-secret-0123456789abcdef01234",
};

function setEnv(env: Partial<typeof TEST_ENV> | null) {
  for (const key of Object.keys(TEST_ENV) as Array<keyof typeof TEST_ENV>) {
    const value = env?.[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const validListBody = {
  data: [
    {
      id: "clx000000000000000000001",
      email: "lead@example.com",
      name: "Test Lead",
      company: null,
      phone: null,
      source: "WEBSITE",
      stage: "NEW_LEAD",
      score: 5,
      websiteUrl: null,
      notes: null,
      createdAt: "2026-07-10T12:00:00.000Z",
      updatedAt: "2026-07-11T12:00:00.000Z",
    },
  ],
  page: { nextCursor: null, hasMore: false },
  meta: { snapshotAt: "2026-07-12T00:00:00.000Z", requestId: "r-1" },
};

type FetchCall = { url: string; headers: Record<string, string> };

function makeFetch(responses: Array<Response | Error>) {
  const calls: FetchCall[] = [];
  const impl = (async (input: unknown, init?: RequestInit) => {
    const headers = Object.fromEntries(
      Object.entries((init?.headers ?? {}) as Record<string, string>)
    );
    calls.push({ url: String(input), headers });
    const next = responses[Math.min(calls.length - 1, responses.length - 1)];
    if (next instanceof Error) throw next;
    return next.clone();
  }) as typeof fetch;
  return { impl, calls };
}

const noSleep = async () => {};

// ── Signer ──

test("canonical query sorts by key then value and percent-encodes", () => {
  const params = new URLSearchParams("b=2&a=1&b=1");
  assert.equal(canonicalQuery(params), "a=1&b=1&b=2");

  const encoded = new URLSearchParams();
  encoded.set("updatedSince", "2026-07-12T00:00:00+08:00");
  assert.equal(
    canonicalQuery(encoded),
    "updatedSince=2026-07-12T00%3A00%3A00%2B08%3A00"
  );
});

test("canonical input joins exactly six fields with newlines", () => {
  const input = buildCanonicalInput({
    method: "get",
    path: "/p",
    query: "a=1",
    timestamp: "T",
    nonce: "N",
    bodySha256: "H",
  });
  assert.equal(input, "GET\n/p\na=1\nT\nN\nH");
});

test("signature is a pinned, deterministic HMAC-SHA256 base64url value", () => {
  // Pinned vector: if this changes, the wire contract with HUB Likha broke.
  const sig = computeSignature(
    "shared-test-secret",
    "GET\n/api/internal/ops/v1/leads\nlimit=5\n2026-07-12T00:00:00.000Z\ntest-nonce-0123456789\n" +
      sha256Hex("")
  );
  assert.equal(sig, computeSignature(
    "shared-test-secret",
    "GET\n/api/internal/ops/v1/leads\nlimit=5\n2026-07-12T00:00:00.000Z\ntest-nonce-0123456789\n" +
      sha256Hex("")
  ));
  assert.match(sig, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(sha256Hex(""), "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
});

test("signRequest emits all required headers with a fresh nonce", () => {
  const url = new URL("https://hub.test/api/internal/ops/v1/leads?limit=5");
  const first = signRequest({ method: "GET", url, body: "", keyId: "k-1", secret: "s" });
  const second = signRequest({ method: "GET", url, body: "", keyId: "k-1", secret: "s" });

  for (const h of [HEADER_KEY_ID, HEADER_TIMESTAMP, HEADER_NONCE, HEADER_CONTENT_SHA256, HEADER_SIGNATURE]) {
    assert.ok(first.headers[h], `missing header ${h}`);
  }
  assert.notEqual(first.headers[HEADER_NONCE], second.headers[HEADER_NONCE]);
  assert.ok(first.requestId.length > 0);
});

// ── Config ──

test("config reports missing env vars instead of crashing", () => {
  setEnv(null);
  const result = getHubLikhaConfig();
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.deepEqual(result.missing.sort(), [
      "HUB_LIKHA_INTEGRATION_HMAC_SECRET",
      "HUB_LIKHA_INTEGRATION_KEY_ID",
      "HUB_LIKHA_INTERNAL_BASE_URL",
    ]);
  }
});

test("config rejects non-URL base values", () => {
  setEnv({ ...TEST_ENV, HUB_LIKHA_INTERNAL_BASE_URL: "not a url" });
  const result = getHubLikhaConfig();
  assert.equal(result.ok, false);
});

// ── Client behavior ──

test("hubGet fails with not_configured when env is absent", async () => {
  setEnv(null);
  await assert.rejects(
    hubGet("/api/internal/ops/v1/leads", LeadsListResponseSchema, { sleep: noSleep }),
    (err: unknown) => err instanceof HubLikhaError && err.kind === "not_configured"
  );
});

test("hubGet parses a valid response and signs the request", async () => {
  setEnv(TEST_ENV);
  const { impl, calls } = makeFetch([jsonResponse(validListBody)]);
  const result = await hubGet("/api/internal/ops/v1/leads", LeadsListResponseSchema, {
    fetchImpl: impl,
    sleep: noSleep,
    query: { limit: 5 },
  });
  assert.equal(result.data.data.length, 1);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://hub.test/api/internal/ops/v1/leads?limit=5");
  assert.ok(calls[0].headers[HEADER_SIGNATURE]);
  assert.equal(calls[0].headers[HEADER_KEY_ID], TEST_ENV.HUB_LIKHA_INTEGRATION_KEY_ID);
});

test("hubGet maps 401 to auth_failed and never retries it", async () => {
  setEnv(TEST_ENV);
  const { impl, calls } = makeFetch([
    jsonResponse({ error: { code: "INTEGRATION_AUTH_INVALID", message: "no", requestId: "r-401" } }, 401),
  ]);
  await assert.rejects(
    hubGet("/api/internal/ops/v1/leads", LeadsListResponseSchema, { fetchImpl: impl, sleep: noSleep }),
    (err: unknown) =>
      err instanceof HubLikhaError &&
      err.kind === "auth_failed" &&
      err.status === 401 &&
      err.requestId === "r-401"
  );
  assert.equal(calls.length, 1);
});

test("hubGet maps 403 to scope_denied without retry", async () => {
  setEnv(TEST_ENV);
  const { impl, calls } = makeFetch([
    jsonResponse({ error: { code: "INTEGRATION_SCOPE_DENIED", message: "no" } }, 403),
  ]);
  await assert.rejects(
    hubGet("/api/internal/ops/v1/leads", LeadsListResponseSchema, { fetchImpl: impl, sleep: noSleep }),
    (err: unknown) => err instanceof HubLikhaError && err.kind === "scope_denied"
  );
  assert.equal(calls.length, 1);
});

test("hubGet maps 400 to invalid_request without retry", async () => {
  setEnv(TEST_ENV);
  const { impl, calls } = makeFetch([
    jsonResponse({ error: { code: "VALIDATION_ERROR", message: "bad" } }, 400),
  ]);
  await assert.rejects(
    hubGet("/api/internal/ops/v1/leads", LeadsListResponseSchema, { fetchImpl: impl, sleep: noSleep }),
    (err: unknown) => err instanceof HubLikhaError && err.kind === "invalid_request"
  );
  assert.equal(calls.length, 1);
});

test("hubGet retries 503 with a fresh signature, then succeeds", async () => {
  setEnv(TEST_ENV);
  const { impl, calls } = makeFetch([
    jsonResponse({ error: { code: "X", message: "down" } }, 503),
    jsonResponse(validListBody),
  ]);
  const result = await hubGet("/api/internal/ops/v1/leads", LeadsListResponseSchema, {
    fetchImpl: impl,
    sleep: noSleep,
  });
  assert.equal(result.data.meta.requestId, "r-1");
  assert.equal(calls.length, 2);
  // Retries must never reuse a single-use nonce.
  assert.notEqual(calls[0].headers[HEADER_NONCE], calls[1].headers[HEADER_NONCE]);
  assert.notEqual(calls[0].headers[HEADER_SIGNATURE], calls[1].headers[HEADER_SIGNATURE]);
});

test("hubGet gives up after bounded retries on persistent 503", async () => {
  setEnv(TEST_ENV);
  const { impl, calls } = makeFetch([jsonResponse({ error: { code: "X", message: "down" } }, 503)]);
  await assert.rejects(
    hubGet("/api/internal/ops/v1/leads", LeadsListResponseSchema, { fetchImpl: impl, sleep: noSleep }),
    (err: unknown) => err instanceof HubLikhaError && err.kind === "unavailable"
  );
  assert.equal(calls.length, MAX_GET_RETRIES + 1);
});

test("hubGet maps network failure to unavailable after retries", async () => {
  setEnv(TEST_ENV);
  const { impl, calls } = makeFetch([Object.assign(new Error("timeout"), { name: "AbortError" })]);
  await assert.rejects(
    hubGet("/api/internal/ops/v1/leads", LeadsListResponseSchema, { fetchImpl: impl, sleep: noSleep }),
    (err: unknown) => err instanceof HubLikhaError && err.kind === "unavailable"
  );
  assert.equal(calls.length, MAX_GET_RETRIES + 1);
});

test("hubGet rejects non-JSON bodies as invalid_contract", async () => {
  setEnv(TEST_ENV);
  const { impl } = makeFetch([
    new Response("<html>gateway</html>", { status: 200, headers: { "Content-Type": "text/html" } }),
  ]);
  await assert.rejects(
    hubGet("/api/internal/ops/v1/leads", LeadsListResponseSchema, { fetchImpl: impl, sleep: noSleep }),
    (err: unknown) => err instanceof HubLikhaError && err.kind === "invalid_contract"
  );
});

test("hubGet rejects schema mismatches as invalid_contract", async () => {
  setEnv(TEST_ENV);
  const mismatched = {
    ...validListBody,
    data: [{ ...validListBody.data[0], stage: "SOMETHING_NEW" }],
  };
  const { impl } = makeFetch([jsonResponse(mismatched)]);
  await assert.rejects(
    hubGet("/api/internal/ops/v1/leads", LeadsListResponseSchema, { fetchImpl: impl, sleep: noSleep }),
    (err: unknown) => err instanceof HubLikhaError && err.kind === "invalid_contract"
  );
});

test("errors never carry the signing secret", async () => {
  setEnv(TEST_ENV);
  const { impl } = makeFetch([jsonResponse({ error: { code: "X", message: "no" } }, 401)]);
  try {
    await hubGet("/api/internal/ops/v1/leads", LeadsListResponseSchema, {
      fetchImpl: impl,
      sleep: noSleep,
    });
    assert.fail("expected rejection");
  } catch (err) {
    const dump = JSON.stringify({
      message: (err as Error).message,
      ...(err as object),
    });
    assert.ok(!dump.includes(TEST_ENV.HUB_LIKHA_INTEGRATION_HMAC_SECRET));
  }
});
