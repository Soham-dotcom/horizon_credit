import { describe, expect, it } from "vitest";
import { isAlertFor } from "@/lib/alerts";
import { TIMELINE_EVENT_TYPES, type VisibleTimelineEvent } from "@/lib/contracts";
import { sharingHistory } from "@/lib/sharing-history";

const event = (
  eventType: VisibleTimelineEvent["eventType"],
  affectedCategories: VisibleTimelineEvent["affectedCategories"],
  extra = {},
): VisibleTimelineEvent => ({
  eventId: `${eventType}-${affectedCategories.join()}`,
  applicationId: "a",
  eventType,
  actorRole: "owner",
  occurredAt: "2026-12-25T00:00:00.000Z",
  fromStatus: "under_review",
  toStatus: "under_review",
  scopeRevision: 1,
  affectedCategories,
  ...extra,
});

describe("sharing history", () => {
  it("tells sharing from withdrawing, even inside one change", () => {
    const history = sharingHistory([
      event("application_submitted", []),
      event("sharing_updated", ["monthly_sales", "debt_and_cash"]),
      event("request_approved", ["customer_detail"], { relatedRequestId: "r1" }),
      event("request_declined", []),
      event("sharing_revoked", ["monthly_sales", "unpaid_bills"]),
    ]);
    expect(history.map(({ shared, withdrawn, requestId }) => [shared, withdrawn, requestId])).toEqual([
      [["monthly_sales", "debt_and_cash"], [], undefined],
      [["customer_detail"], [], "r1"],
      [["unpaid_bills"], ["monthly_sales"], undefined],
    ]);
  });
});

describe("alerts", () => {
  it("tells each side only what the other side did", () => {
    const seenBy = (role: "owner" | "lender") =>
      TIMELINE_EVENT_TYPES.filter((type) => isAlertFor(role, event(type, [])));
    expect(seenBy("owner")).toEqual(["review_started", "information_requested", "decision_recorded"]);
    expect(seenBy("lender")).toEqual([
      "application_submitted", "sharing_updated", "sharing_revoked", "request_approved", "request_declined",
    ]);
  });

  it("keeps the owner's drafting private", () => {
    expect(isAlertFor("lender", event("sharing_updated", ["monthly_sales"], { toStatus: "draft" }))).toBe(false);
  });
});
