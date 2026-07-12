import {
  HubLikhaError,
  listHubLeads,
  toHubLikhaError,
  type HubLead,
  type HubListResult,
} from "@/lib/hub-likha";

/**
 * Leads — live, read-only view of HUB Likha-owned leads over the signed
 * private API. LikhaOps keeps no writable copy of leads and there is no
 * seed-data fallback: every failure renders an explicit state.
 */

export const dynamic = "force-dynamic";

const PAGE_SIZE = 50;

const stageLabels: Record<HubLead["stage"], string> = {
  NEW_LEAD: "New",
  CONTACTED: "Contacted",
  QUALIFIED: "Qualified",
  PROPOSAL_SENT: "Proposal sent",
  NEGOTIATION: "Negotiation",
  WON: "Won",
  LOST: "Lost",
};

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString("en-PH", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <section className="space-y-6">
      <div className="rounded-3xl border border-white/10 bg-white/5 p-8">
        <p className="text-sm uppercase tracking-[0.3em] text-accent-200">Leads</p>
        <h1 className="mt-3 text-3xl font-semibold text-white">HUB Likha leads</h1>
        <p className="mt-4 max-w-2xl text-sm leading-6 text-slate-300">
          Live, read-only view of leads owned by the HUB Likha production system.
          Lead records are managed on HUB Likha — LikhaOps does not keep a local copy.
        </p>
      </div>
      {children}
    </section>
  );
}

function StateCard({
  title,
  body,
  tone = "info",
  requestId,
}: {
  title: string;
  body: string;
  tone?: "info" | "error";
  requestId?: string | null;
}) {
  const border = tone === "error" ? "border-red-400/40" : "border-white/10";
  return (
    <div className={`rounded-3xl border ${border} bg-white/5 p-8`}>
      <h2 className="text-xl font-semibold text-white">{title}</h2>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-300">{body}</p>
      {requestId ? (
        <p className="mt-2 text-xs text-slate-500">Request ID: {requestId}</p>
      ) : null}
      <a
        href="/leads"
        className="mt-6 inline-block rounded-xl border border-accent-300 bg-accent-500/25 px-4 py-2 text-sm font-medium text-white hover:bg-accent-500/40"
      >
        Retry
      </a>
    </div>
  );
}

function errorState(error: HubLikhaError) {
  switch (error.kind) {
    case "not_configured":
      return (
        <StateCard
          title="HUB Likha connection not configured"
          body="This workstation has no HUB Likha integration credentials. Set HUB_LIKHA_INTERNAL_BASE_URL, HUB_LIKHA_INTEGRATION_KEY_ID, and HUB_LIKHA_INTEGRATION_HMAC_SECRET in the local server environment (see the private network setup guide), then retry."
        />
      );
    case "auth_failed":
      return (
        <StateCard
          tone="error"
          title="Authentication failed"
          body="HUB Likha rejected the integration credentials. The key may be revoked, expired, or the secret out of date — check the key rotation runbook before retrying."
          requestId={error.requestId}
        />
      );
    case "scope_denied":
      return (
        <StateCard
          tone="error"
          title="Not authorized"
          body="The integration key does not carry the ops:leads:read scope. Provision the correct scope on HUB Likha."
          requestId={error.requestId}
        />
      );
    case "rate_limited":
      return (
        <StateCard
          tone="error"
          title="Rate limited"
          body="HUB Likha is rate limiting this workstation. Wait a minute before retrying."
          requestId={error.requestId}
        />
      );
    case "invalid_contract":
      return (
        <StateCard
          tone="error"
          title="Unexpected response from HUB Likha"
          body="The response did not match the v1 data contract. The two systems may be on incompatible versions — do not trust partial data; verify deployed versions on both sides."
          requestId={error.requestId}
        />
      );
    default:
      return (
        <StateCard
          tone="error"
          title="HUB Likha is unavailable"
          body="The private connection to HUB Likha failed or timed out. The production site is unaffected; check Tailscale connectivity from this workstation, then retry. No cached or seed data is shown in place of live data."
          requestId={error.requestId}
        />
      );
  }
}

export default async function LeadsPage({
  searchParams,
}: {
  searchParams: Promise<{ cursor?: string }>;
}) {
  const params = await searchParams;
  const cursor = typeof params.cursor === "string" ? params.cursor : undefined;

  let result: HubListResult<HubLead>;
  try {
    result = await listHubLeads({ limit: PAGE_SIZE, cursor });
  } catch (err) {
    return <Shell>{errorState(toHubLikhaError(err))}</Shell>;
  }

  const { items, page, meta, fetchedAt } = result;

  const stageCounts = (Object.keys(stageLabels) as HubLead["stage"][])
    .map((stage) => ({
      stage,
      count: items.filter((lead) => lead.stage === stage).length,
    }))
    .filter((entry) => entry.count > 0);

  return (
    <Shell>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 px-5 py-4">
        <p className="text-xs text-slate-400">
          Last refreshed {formatDate(fetchedAt)} · snapshot {formatDate(meta.snapshotAt)} ·
          request {meta.requestId}
        </p>
        <a
          href="/leads"
          className="rounded-xl border border-accent-300 bg-accent-500/25 px-4 py-2 text-sm font-medium text-white hover:bg-accent-500/40"
        >
          Refresh
        </a>
      </div>

      {items.length === 0 ? (
        <div className="rounded-3xl border border-white/10 bg-white/5 p-8">
          <h2 className="text-xl font-semibold text-white">No leads yet</h2>
          <p className="mt-3 text-sm leading-6 text-slate-300">
            HUB Likha returned no leads{cursor ? " on this page" : ""}. New website
            submissions will appear here automatically.
          </p>
        </div>
      ) : (
        <>
          {stageCounts.length > 0 ? (
            <div className="grid gap-4 md:grid-cols-4">
              {stageCounts.map((item) => (
                <article
                  key={item.stage}
                  className="rounded-2xl border border-white/10 bg-white/5 p-5"
                >
                  <p className="text-sm uppercase tracking-[0.2em] text-slate-400">
                    {stageLabels[item.stage]}
                  </p>
                  <p className="mt-2 text-3xl font-semibold text-white">{item.count}</p>
                </article>
              ))}
            </div>
          ) : null}

          <div className="overflow-hidden rounded-3xl border border-white/10 bg-white/5">
            <table className="min-w-full divide-y divide-white/10 text-left text-sm">
              <thead className="bg-black/20 text-slate-300">
                <tr>
                  <th className="px-6 py-4 font-medium">Lead</th>
                  <th className="px-6 py-4 font-medium">Company</th>
                  <th className="px-6 py-4 font-medium">Source</th>
                  <th className="px-6 py-4 font-medium">Stage</th>
                  <th className="px-6 py-4 font-medium">Score</th>
                  <th className="px-6 py-4 font-medium">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {items.map((lead) => (
                  <tr key={lead.id} className="text-slate-200">
                    <td className="px-6 py-4">
                      <p className="font-medium text-white">{lead.name ?? lead.email}</p>
                      <p className="text-xs text-slate-400">{lead.email}</p>
                    </td>
                    <td className="px-6 py-4">{lead.company ?? "—"}</td>
                    <td className="px-6 py-4 capitalize">{lead.source.toLowerCase()}</td>
                    <td className="px-6 py-4">{stageLabels[lead.stage]}</td>
                    <td className="px-6 py-4">{lead.score}</td>
                    <td className="px-6 py-4 text-slate-300">{formatDate(lead.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {page.hasMore && page.nextCursor ? (
            <div className="flex justify-end">
              <a
                href={`/leads?cursor=${encodeURIComponent(page.nextCursor)}`}
                className="rounded-xl border border-white/15 px-4 py-2 text-sm text-slate-200 hover:border-accent-300"
              >
                Older leads →
              </a>
            </div>
          ) : null}
        </>
      )}
    </Shell>
  );
}
