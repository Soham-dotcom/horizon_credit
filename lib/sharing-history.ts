import type { DisclosureCategory, VisibleTimelineEvent } from "@/lib/contracts";

export interface SharingChange {
  readonly eventId: string;
  readonly occurredAt: string;
  readonly scopeRevision: number;
  readonly shared: readonly DisclosureCategory[];
  readonly withdrawn: readonly DisclosureCategory[];
  /** Set when the owner allowed a request, rather than changing it unasked. */
  readonly requestId?: string;
}

/**
 * Lists every sharing change, oldest first. An event stores which categories
 * changed, so one that was already shared must have been withdrawn.
 */
export function sharingHistory(timeline: readonly VisibleTimelineEvent[]): SharingChange[] {
  const current = new Set<DisclosureCategory>();
  const changes: SharingChange[] = [];
  for (const event of timeline) {
    if (
      event.affectedCategories.length === 0 ||
      !["sharing_updated", "sharing_revoked", "request_approved"].includes(event.eventType)
    ) {
      continue;
    }
    const withdrawn = event.affectedCategories.filter((c) => current.has(c));
    const shared = event.affectedCategories.filter((c) => !current.has(c));
    withdrawn.forEach((c) => current.delete(c));
    shared.forEach((c) => current.add(c));
    changes.push({
      eventId: event.eventId,
      occurredAt: event.occurredAt,
      scopeRevision: event.scopeRevision,
      shared,
      withdrawn,
      ...(event.relatedRequestId ? { requestId: event.relatedRequestId } : {}),
    });
  }
  return changes;
}
