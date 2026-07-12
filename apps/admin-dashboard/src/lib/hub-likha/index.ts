/**
 * HUB Likha integration boundary. This directory is the ONLY place in
 * LikhaOps that may know the HUB base URL, load the signing secret, or
 * speak the wire contract. UI components and route handlers consume the
 * repository functions exported here — never fetch HUB Likha directly.
 */

export { isHubLikhaConfigured } from "./config";
export { HubLikhaError, toHubLikhaError, type HubLikhaErrorKind } from "./errors";
export {
  listHubLeads,
  getHubLead,
  type ListHubLeadsParams,
} from "./leads.repository";
export type { HubLead, HubLeadStage, HubLeadSource } from "./schemas";
export type { HubListResult, HubPage, HubListMeta } from "./pagination";
