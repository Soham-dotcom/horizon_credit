import type { NextRequest } from "next/server";
import { loadCase } from "@/lib/case/load";
import {
  LoanReplayRequestSchema,
  LoanReplayResponseSchema,
} from "@/lib/contracts";
import { assertCase, readBody, respond } from "@/lib/server/api";
import { readApplication } from "@/lib/server/application-store";
import { replayLoanForViewer } from "@/lib/server/loan-replay";
import { requireViewer } from "@/lib/server/session";

export function POST(request: NextRequest) {
  return respond(LoanReplayResponseSchema, async () => {
    const viewer = requireViewer(request);
    const input = await readBody(request, LoanReplayRequestSchema);
    assertCase(input.caseId);
    const loaded = await loadCase();
    return replayLoanForViewer(viewer, await readApplication(), loaded, input);
  });
}
