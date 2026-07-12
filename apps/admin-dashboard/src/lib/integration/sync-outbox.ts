#!/usr/bin/env node

/**
 * Sync Outbox — Claim, process, and acknowledge/fail outbox events
 * from HUB Likha's IntegrationOutbox using the claim/ack/fail protocol.
 *
 * Usage:
 *   LIKHAOPS_INTAKE_URL=https://hublikha.com LIKHAOPS_OUTBOX_SYNC_SECRET=... npx tsx src/lib/integration/sync-outbox.ts
 *
 * Environment:
 *   LIKHAOPS_INTAKE_URL       — HUB Likha base URL (default: http://localhost:3000)
 *   LIKHAOPS_OUTBOX_SYNC_SECRET — Shared secret for Bearer auth
 *   OUTBOX_LIMIT               — Max events to claim per run (default: 20)
 *   LOCK_OWNER                 — Worker identifier (default: likhaops-sync)
 *
 * While LikhaOps is local, run this command periodically to claim new
 * lead/contact submissions from HUB Likha's transactional outbox.
 * After both apps are on the same VPS, HUB Likha delivers directly
 * to http://127.0.0.1:3002/api/intake/lead.
 */

const BASE_URL = process.env.LIKHAOPS_INTAKE_URL || 'http://localhost:3000';
const SECRET = process.env.LIKHAOPS_OUTBOX_SYNC_SECRET;
const LIMIT = Number(process.env.OUTBOX_LIMIT) || 20;
const LOCK_OWNER = process.env.LOCK_OWNER || 'likhaops-sync';

if (!SECRET) {
  console.error('❌ LIKHAOPS_OUTBOX_SYNC_SECRET is required');
  process.exit(1);
}

interface ClaimedEvent {
  id: string;
  claimToken: string;
  eventType: string;
  aggregateType: string;
  aggregateId: string | null;
  idempotencyKey: string;
  payload: Record<string, unknown>;
  attempts: number;
  createdAt: string;
}

/** POST to /api/integration/outbox/claim with Bearer token to claim events. */
async function claimEvents(): Promise<ClaimedEvent[]> {
  const url = `${BASE_URL}/api/integration/outbox/claim`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${SECRET}`,
    },
    body: JSON.stringify({ limit: LIMIT, lockOwner: LOCK_OWNER }),
    signal: AbortSignal.timeout(15_000),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => 'Unknown error');
    throw new Error(`Claim failed: HTTP ${res.status} — ${text}`);
  }

  const data = await res.json();
  return data.events ?? [];
}

/** POST to /api/integration/outbox/ack to mark an event as delivered. */
async function acknowledgeEvent(eventId: string, claimToken: string): Promise<boolean> {
  const url = `${BASE_URL}/api/integration/outbox/ack`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${SECRET}`,
    },
    body: JSON.stringify({ eventId, claimToken }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => 'Unknown error');
    console.warn(`⚠️  Acknowledge failed for ${eventId}: HTTP ${res.status} — ${text}`);
    return false;
  }

  return true;
}

/** POST to /api/integration/outbox/fail to report a delivery failure. */
async function failEvent(eventId: string, claimToken: string, error: string, responseCode?: number): Promise<boolean> {
  const url = `${BASE_URL}/api/integration/outbox/fail`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${SECRET}`,
    },
    body: JSON.stringify({ eventId, claimToken, error, responseCode }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => 'Unknown error');
    console.warn(`⚠️  Fail request failed for ${eventId}: HTTP ${res.status} — ${text}`);
    return false;
  }

  return true;
}

/** Process a single claimed event. Returns true if successful. */
async function processEvent(event: ClaimedEvent): Promise<boolean> {
  console.log(`\n📦 Processing ${event.eventType} [${event.id}]`);

  try {
    // TODO: Phase 3 — Replace with actual repository/service call
    // For now, log and acknowledge to clear the outbox
    switch (event.eventType) {
      case 'contact.submitted': {
        console.log(`   Contact from: ${event.payload.fromEmail}`);
        console.log(`   Service needed: ${event.payload.serviceNeeded}`);
        // In Phase 3+, this will call leads.service.ts to create a lead
        break;
      }
      case 'lead.submitted': {
        console.log(`   Lead: ${event.payload.email}`);
        break;
      }
      default:
        console.log(`   Unknown event type: ${event.eventType}`);
    }

    return true;
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error(`   ❌ Error: ${message}`);
    return false;
  }
}

async function main() {
  console.log(`🔌 Syncing outbox from ${BASE_URL} (lockOwner: ${LOCK_OWNER})...\n`);

  let events: ClaimedEvent[];
  try {
    events = await claimEvents();
  } catch (err) {
    console.error(`❌ Failed to claim events:`, err);
    process.exit(1);
  }

  if (events.length === 0) {
    console.log('✅ No pending events.');
    return;
  }

  console.log(`📋 Claimed ${events.length} event(s):`);

  let delivered = 0;
  let failed = 0;

  for (const event of events) {
    const ok = await processEvent(event);

    if (ok) {
      const acked = await acknowledgeEvent(event.id, event.claimToken);
      if (acked) {
        delivered++;
      } else {
        console.error(`   ❌ Failed to acknowledge ${event.id} — will be retried`);
        failed++;
      }
    } else {
      const failedAck = await failEvent(event.id, event.claimToken, 'Processing error in LikhaOps');
      if (failedAck) {
        failed++;
      } else {
        console.error(`   ❌ Failed to report failure for ${event.id} — will be retried`);
        failed++;
      }
    }
  }

  console.log(`\n✅ Sync complete: ${delivered} delivered, ${failed} failed`);
}

main().catch((err) => {
  console.error('❌ Sync failed:', err);
  process.exit(1);
});
