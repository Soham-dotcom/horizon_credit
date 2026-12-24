import type { NextRequest } from "next/server";
import {
  evaluateSharingMutation,
  projectTimelineEventForViewer,
} from "@/lib/access";
import { loadCase } from "@/lib/case/load";
import {
  SharingMutationRequestSchema,
  SharingMutationResponseSchema,
} from "@/lib/contracts";
import { readBody, respond } from "@/lib/server/api";
import { newMeta, updateApplication } from "@/lib/server/application-store";
import { requireViewer } from "@/lib/server/session";

/** A preview returns the unchanged application, so nothing is saved. */
export function POST(request: NextRequest) {
  return respond(SharingMutationResponseSchema, async () => {
    const viewer = requireViewer(request);
    const input = await readBody(request, SharingMutationRequestSchema);
    const { snapshot } = await loadCase();
    const { nextApplication, event, ...result } = await updateApplication(
      (current) =>
        evaluateSharingMutation(viewer, current, snapshot, input, newMeta()),
    );
    return {
      ...result,
      scopeRevision: nextApplication.scopeRevision,
      event: event && projectTimelineEventForViewer(event, viewer.role),
    };
  });
}
