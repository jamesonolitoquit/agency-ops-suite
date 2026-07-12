/**
 * Browser-bundle secret check: fails if the built client-side JavaScript
 * (.next/static) references HUB Likha integration secrets or signing
 * internals. Run after `next build`:
 *
 *   npm run check:bundle-secrets --workspace apps/admin-dashboard
 */

import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";

const STATIC_DIR = new URL("../.next/static", import.meta.url).pathname
  // Windows pathname from file URL starts with a leading slash before the drive letter.
  .replace(/^\/([A-Za-z]:)/, "$1");

const FORBIDDEN = [
  "HUB_LIKHA_INTEGRATION_HMAC_SECRET",
  "HUB_LIKHA_INTEGRATION_KEY_ID",
  "HUB_LIKHA_INTERNAL_BASE_URL",
  "X-LikhaOps-Signature",
  "hub-likha/config",
];

// The actual secret value, if present in this shell, must never appear either.
const liveSecret = process.env.HUB_LIKHA_INTEGRATION_HMAC_SECRET;
if (liveSecret && liveSecret.length >= 16) FORBIDDEN.push(liveSecret);

function* walk(dir) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) yield* walk(full);
    else if (/\.(js|mjs|txt|json)$/.test(entry)) yield full;
  }
}

if (!existsSync(STATIC_DIR)) {
  console.error(`check-bundle-secrets: ${STATIC_DIR} not found — run next build first.`);
  process.exit(2);
}

const offenders = [];
for (const file of walk(STATIC_DIR)) {
  const content = readFileSync(file, "utf8");
  for (const marker of FORBIDDEN) {
    if (content.includes(marker)) offenders.push({ file, marker });
  }
}

if (offenders.length > 0) {
  console.error("❌ Integration secret material found in browser bundles:");
  for (const { file, marker } of offenders) {
    const shown = liveSecret && marker === liveSecret ? "<live secret value>" : marker;
    console.error(`   ${file} contains "${shown}"`);
  }
  process.exit(1);
}

console.log("✅ No HUB Likha integration secret material in browser bundles.");
