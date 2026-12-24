import type { NextRequest } from "next/server";
import { DemoSessionResponseSchema } from "@/lib/contracts";
import { respond } from "@/lib/server/api";
import { resetApplication } from "@/lib/server/application-store";
import { requireViewer } from "@/lib/server/session";

/** Demo only: either role can start the case again from an empty draft. */
export function POST(request: NextRequest) {
  return respond(DemoSessionResponseSchema, async () => {
    const { role } = requireViewer(request);
    await resetApplication();
    return { role };
  });
}
