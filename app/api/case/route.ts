import type { NextRequest } from "next/server";
import { projectCaseForViewer } from "@/lib/access";
import { loadCase } from "@/lib/case/load";
import { GetCaseQuerySchema, GetCaseResponseSchema } from "@/lib/contracts";
import { assertCase, parseInput, respond } from "@/lib/server/api";
import { readApplication } from "@/lib/server/application-store";
import { requireViewer } from "@/lib/server/session";

export function GET(request: NextRequest) {
  return respond(GetCaseResponseSchema, async () => {
    const viewer = requireViewer(request);
    const query = parseInput(
      GetCaseQuerySchema,
      Object.fromEntries(request.nextUrl.searchParams),
    );
    assertCase(query.caseId);
    const { snapshot } = await loadCase();
    // Read permissions last so a withdrawal during loading still applies.
    return projectCaseForViewer(viewer, await readApplication(), snapshot);
  });
}
