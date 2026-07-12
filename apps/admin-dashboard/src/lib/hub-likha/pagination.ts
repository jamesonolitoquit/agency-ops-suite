/**
 * Pagination types for HUB Likha list endpoints. Cursors are opaque server
 * tokens — LikhaOps never decodes or fabricates them.
 */

export interface HubPage {
  nextCursor: string | null;
  hasMore: boolean;
}

export interface HubListMeta {
  snapshotAt: string;
  requestId: string;
}

export interface HubListResult<T> {
  items: T[];
  page: HubPage;
  meta: HubListMeta;
  /** Local wall-clock time the fetch completed (for "last refreshed" UI). */
  fetchedAt: string;
}
