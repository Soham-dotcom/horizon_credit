import type { NextRequest } from "next/server";
import {
  evaluateCreditDecision,
  projectTimelineEventForViewer,
} from "@/lib/access";
import { loadCase } from "@/lib/case/load";
import {
  RecordDecisionRequestSchema,
  RecordDecisionResponseSchema,
} from "@/lib/contracts";
import { readBody, respond } from "@/lib/server/api";
import { newMeta, updateApplication } from "@/lib/server/application-store";
import { requireViewer } from "@/lib/server/session";

export function POST(request: NextRequest) {
  return respond(RecordDecisionResponseSchema, async () => {
    const viewer = requireViewer(request);
    const input = await readBody(request, RecordDecisionRequestSchema);
    const { snapshot } = await loadCase();
    const { nextApplication, decision, event } = await updateApplication(
      (current) =>
        evaluateCreditDecision(viewer, current, snapshot, input, newMeta()),
    );
    return {
      decision,
      applicationStatus: decision.outcome,
      applicationRevision: nextApplication.applicationRevision,
      event: projectTimelineEventForViewer(event, viewer.role),
    };
  });
}
