import { z } from "zod";

/**
 * LikhaOps-side copy of the HUB Likha internal API v1 contract.
 * Source of truth: deployhubph/docs/integration/LIKHAOPS_API_V1.md.
 * Every response is parsed through these schemas; a mismatch is surfaced as
 * an explicit invalid_contract error, never ignored.
 *
 * Deliberately duplicated rather than shared: the handoff defers a shared
 * contract package until v1 stabilizes (no Prisma models, no runtime
 * coupling between the repositories).
 */

export const leadStageValues = [
  "NEW_LEAD",
  "CONTACTED",
  "QUALIFIED",
  "PROPOSAL_SENT",
  "NEGOTIATION",
  "WON",
  "LOST",
] as const;

export const leadSourceValues = [
  "WEBSITE",
  "AUDIT",
  "REFERRAL",
  "SOCIAL",
  "EMAIL",
  "PHONE",
  "OTHER",
] as const;

export type HubLeadStage = (typeof leadStageValues)[number];
export type HubLeadSource = (typeof leadSourceValues)[number];

export const HubLeadSchema = z.object({
  id: z.string().min(1),
  email: z.string(),
  name: z.string().nullable(),
  company: z.string().nullable(),
  phone: z.string().nullable(),
  source: z.enum(leadSourceValues),
  stage: z.enum(leadStageValues),
  score: z.number().int(),
  websiteUrl: z.string().nullable(),
  notes: z.string().nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});

export type HubLead = z.infer<typeof HubLeadSchema>;

export const LeadsListResponseSchema = z.object({
  data: z.array(HubLeadSchema),
  page: z.object({
    nextCursor: z.string().nullable(),
    hasMore: z.boolean(),
  }),
  meta: z.object({
    snapshotAt: z.iso.datetime(),
    requestId: z.string(),
  }),
});

export type LeadsListResponse = z.infer<typeof LeadsListResponseSchema>;

export const LeadDetailResponseSchema = z.object({
  data: HubLeadSchema,
  meta: z.object({
    snapshotAt: z.iso.datetime(),
    requestId: z.string(),
  }),
});

export type LeadDetailResponse = z.infer<typeof LeadDetailResponseSchema>;

export const HubErrorEnvelopeSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    requestId: z.string().optional(),
  }),
});
