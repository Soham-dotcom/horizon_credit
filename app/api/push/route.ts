import type { NextRequest } from "next/server";
import {
  PushKeyResponseSchema,
  SubscribeToPushRequestSchema,
  UnsubscribeFromPushRequestSchema,
} from "@/lib/contracts";
import { readBody, respond } from "@/lib/server/api";
import { pushPublicKey, subscribe, unsubscribe } from "@/lib/server/push";
import { requireViewer } from "@/lib/server/session";

export function GET(request: NextRequest) {
  return respond(PushKeyResponseSchema, async () => {
    requireViewer(request);
    return { publicKey: await pushPublicKey() };
  });
}

/** The role comes from the session, so nobody can ask for the other side's alerts. */
export function POST(request: NextRequest) {
  return respond(PushKeyResponseSchema, async () => {
    const { role } = requireViewer(request);
    const { subscription, locale } = await readBody(request, SubscribeToPushRequestSchema);
    await subscribe({ ...subscription, role, locale });
    return { publicKey: null };
  });
}

export function DELETE(request: NextRequest) {
  return respond(PushKeyResponseSchema, async () => {
    requireViewer(request);
    const { endpoint } = await readBody(request, UnsubscribeFromPushRequestSchema);
    await unsubscribe([endpoint]);
    return { publicKey: null };
  });
}
