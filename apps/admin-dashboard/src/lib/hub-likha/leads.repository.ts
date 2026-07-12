import { hubGet } from "./client";
import {
  LeadDetailResponseSchema,
  LeadsListResponseSchema,
  type HubLead,
  type HubLeadSource,
  type HubLeadStage,
} from "./schemas";
import type { HubListResult } from "./pagination";

/**
 * Read-only repository for HUB Likha-owned leads.
 * LikhaOps never writes leads — HUB Likha is the single writable owner.
 */

export interface ListHubLeadsParams {
  limit?: number;
  cursor?: string;
  updatedSince?: string;
  status?: HubLeadStage;
  source?: HubLeadSource;
}

export async function listHubLeads(
  params: ListHubLeadsParams = {}
): Promise<HubListResult<HubLead>> {
  const { data } = await hubGet("/api/internal/ops/v1/leads", LeadsListResponseSchema, {
    query: {
      limit: params.limit,
      cursor: params.cursor,
      updatedSince: params.updatedSince,
      status: params.status,
      source: params.source,
    },
  });

  return {
    items: data.data,
    page: data.page,
    meta: data.meta,
    fetchedAt: new Date().toISOString(),
  };
}

export async function getHubLead(id: string): Promise<HubLead> {
  const { data } = await hubGet(
    `/api/internal/ops/v1/leads/${encodeURIComponent(id)}`,
    LeadDetailResponseSchema
  );
  return data.data;
}
