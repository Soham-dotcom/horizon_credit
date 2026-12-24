import type { NextRequest } from "next/server";
import {
  evaluateInformationRequestCreation,
  projectTimelineEventForViewer,
} from "@/lib/access";
import {
  CreateInformationRequestBodySchema,
  CreateInformationRequestResponseSchema,
} from "@/lib/contracts";
import { readBody, respond } from "@/lib/server/api";
import { newMeta, updateApplication } from "@/lib/server/application-store";
import { requireViewer } from "@/lib/server/session";

export function POST(request: NextRequest) {
  return respond(CreateInformationRequestResponseSchema, async () => {
    const viewer = requireViewer(request);
    const input = await readBody(request, CreateInformationRequestBodySchema);
    const { nextApplication, request: created, event } = await updateApplication(
      (current) =>
        evaluateInformationRequestCreation(viewer, current, input, newMeta()),
    );
    return {
      request: created,
      applicationStatus: nextApplication.status,
      applicationRevision: nextApplication.applicationRevision,
      pendingRequestCount: nextApplication.requests.filter(
        (r) => r.status === "pending",
      ).length,
      event: projectTimelineEventForViewer(event, viewer.role),
    };
  });
}
