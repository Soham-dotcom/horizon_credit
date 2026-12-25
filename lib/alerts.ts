import type { ActorRole, TimelineEventType } from "@/lib/contracts";

/** What each side is told about. Always something the other side did. */
const ALERTS = {
  owner: ["review_started", "information_requested", "decision_recorded"],
  lender: [
    "application_submitted",
    "sharing_updated",
    "sharing_revoked",
    "request_approved",
    "request_declined",
  ],
} as const satisfies Record<ActorRole, readonly TimelineEventType[]>;

export type AlertType = (typeof ALERTS)[ActorRole][number];

interface AlertEvent {
  readonly eventType: TimelineEventType;
  readonly toStatus: string;
}

/** Drafting stays private, so nothing before submission is an alert. */
export function isAlertFor<T extends AlertEvent>(
  role: ActorRole,
  event: T,
): event is T & { readonly eventType: AlertType } {
  return (
    event.toStatus !== "draft" &&
    (ALERTS[role] as readonly TimelineEventType[]).includes(event.eventType)
  );
}
