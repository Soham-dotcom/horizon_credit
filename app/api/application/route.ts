import type { NextRequest } from "next/server";
import {
  evaluateApplicationSubmission,
  evaluateDraftTermsUpdate,
  projectApplicationForViewer,
  projectTimelineEventForViewer,
} from "@/lib/access";
import { loadCase } from "@/lib/case/load";
import {
  GetApplicationResponseSchema,
  SubmitApplicationRequestSchema,
  SubmitApplicationResponseSchema,
  UpdateDraftTermsRequestSchema,
} from "@/lib/contracts";
import { readBody, respond } from "@/lib/server/api";
import {
  newMeta,
  readApplication,
  updateApplication,
} from "@/lib/server/application-store";
import { requireViewer } from "@/lib/server/session";

export function GET(request: NextRequest) {
  return respond(GetApplicationResponseSchema, async () => {
    const viewer = requireViewer(request);
    const { snapshot } = await loadCase();
    return projectApplicationForViewer(viewer, await readApplication(), snapshot);
  });
}

export function PATCH(request: NextRequest) {
  return respond(GetApplicationResponseSchema, async () => {
    const viewer = requireViewer(request);
    const input = await readBody(request, UpdateDraftTermsRequestSchema);
    const { nextApplication } = await updateApplication((current) =>
      evaluateDraftTermsUpdate(viewer, current, input, newMeta()),
    );
    return projectApplicationForViewer(viewer, nextApplication);
  });
}

export function POST(request: NextRequest) {
  return respond(SubmitApplicationResponseSchema, async () => {
    const viewer = requireViewer(request);
    const input = await readBody(request, SubmitApplicationRequestSchema);
    // Refuse to submit a case whose figures cannot be shown to the lender.
    const { snapshot } = await loadCase();
    const { nextApplication, event } = await updateApplication((current) =>
      evaluateApplicationSubmission(viewer, current, input, newMeta()),
    );
    return {
      application: projectApplicationForViewer(viewer, nextApplication, snapshot),
      event: projectTimelineEventForViewer(event, viewer.role),
    };
  });
}
