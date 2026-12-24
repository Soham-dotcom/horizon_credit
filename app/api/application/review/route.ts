import type { NextRequest } from "next/server";
import {
  evaluateStartLenderReview,
  HorizonApiError,
  projectApplicationForViewer,
} from "@/lib/access";
import { loadCase } from "@/lib/case/load";
import {
  GetApplicationResponseSchema,
  StartReviewRequestSchema,
} from "@/lib/contracts";
import { readBody, respond } from "@/lib/server/api";
import { newMeta, updateApplication } from "@/lib/server/application-store";
import { requireViewer } from "@/lib/server/session";

/** Lender starts a submitted review, or resumes it after the owner responds. */
export function POST(request: NextRequest) {
  return respond(GetApplicationResponseSchema, async () => {
    const viewer = requireViewer(request);
    const input = await readBody(request, StartReviewRequestSchema);
    const { snapshot } = await loadCase();
    const { nextApplication } = await updateApplication((current) => {
      if (input.applicationId !== current.applicationId) {
        throw new HorizonApiError("NOT_FOUND", "Application not found.");
      }
      return evaluateStartLenderReview(
        viewer,
        current,
        input.expectedApplicationRevision,
        newMeta(),
      );
    });
    return projectApplicationForViewer(viewer, nextApplication, snapshot);
  });
}
