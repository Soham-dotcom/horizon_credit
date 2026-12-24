import type { NextRequest } from "next/server";
import { askHorizon } from "@/lib/ai/ask";
import { geminiProvider } from "@/lib/ai/provider";
import { loadCase } from "@/lib/case/load";
import { AskHorizonRequestSchema, AskHorizonResponseSchema } from "@/lib/contracts";
import { assertCase, readBody, respond } from "@/lib/server/api";
import { readApplication } from "@/lib/server/application-store";
import { requireViewer } from "@/lib/server/session";

export function POST(request: NextRequest) {
  return respond(AskHorizonResponseSchema, async () => {
    const viewer = requireViewer(request);
    const input = await readBody(request, AskHorizonRequestSchema);
    assertCase(input.caseId);
    return askHorizon({
      input,
      viewer,
      loaded: await loadCase(),
      provider: geminiProvider(),
      readApplication,
    });
  });
}
