import type { NextRequest } from "next/server";
import {
  DemoSessionResponseSchema,
  StartDemoSessionRequestSchema,
} from "@/lib/contracts";
import { readBody, respond } from "@/lib/server/api";
import {
  createSessionToken,
  getViewer,
  setSessionCookie,
} from "@/lib/server/session";

export function GET(request: NextRequest) {
  return respond(DemoSessionResponseSchema, async () => ({
    role: getViewer(request)?.role ?? null,
  }));
}

export async function POST(request: NextRequest) {
  let token: string | undefined;
  const response = await respond(DemoSessionResponseSchema, async () => {
    const { role } = await readBody(request, StartDemoSessionRequestSchema);
    token = createSessionToken(role);
    return { role };
  });
  if (token) {
    setSessionCookie(request, response, token);
  }
  return response;
}

export async function DELETE(request: NextRequest) {
  const response = await respond(DemoSessionResponseSchema, async () => ({
    role: null,
  }));
  setSessionCookie(request, response, null);
  return response;
}
