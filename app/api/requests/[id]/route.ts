import type { NextRequest } from "next/server";
import {
  evaluateInformationRequestResponse,
  projectTimelineEventForViewer,
} from "@/lib/access";
import {
  RespondToRequestBodySchema,
  RespondToRequestParamsSchema,
  RespondToRequestResponseSchema,
} from "@/lib/contracts";
import { parseInput, readBody, respond } from "@/lib/server/api";
import { newMeta, updateApplication } from "@/lib/server/application-store";
import { requireViewer } from "@/lib/server/session";

export function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  return respond(RespondToRequestResponseSchema, async () => {
    const viewer = requireViewer(request);
    const { id } = parseInput(RespondToRequestParamsSchema, await params);
    const input = await readBody(request, RespondToRequestBodySchema);
    const result = await updateApplication((current) =>
      evaluateInformationRequestResponse(viewer, current, id, input, newMeta()),
    );
    return {
      request: result.request,
      applicationStatus: result.nextApplication.status,
      applicationRevision: result.nextApplication.applicationRevision,
      scopeRevision: result.nextApplication.scopeRevision,
      grantedCategories: result.nextApplication.grantedCategories,
      pendingRequestCount: result.pendingRequestCount,
      event: projectTimelineEventForViewer(result.event, viewer.role),
    };
  });
}
