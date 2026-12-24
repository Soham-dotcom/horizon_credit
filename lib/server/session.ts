import { createHmac, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  type CaseMembership,
  createVerifiedServerViewer,
  HorizonApiError,
  type VerifiedViewerContext,
} from "@/lib/access";
import { CASE_ID } from "@/lib/case/adapter";
import { type ActorRole, ActorRoleSchema } from "@/lib/contracts";

/**
 * Demo sessions: anyone may pick a role, there is no password. The signed,
 * HTTP-only cookie only makes the chosen role a server fact, so a page or
 * request body can never claim the other one.
 */
export const SESSION_COOKIE = "horizon_session";
const MAX_AGE_SECONDS = 12 * 60 * 60;

export const DEMO_MEMBERSHIP: CaseMembership = {
  caseId: CASE_ID,
  ownerId: "demo-owner",
  lenderId: "demo-lender",
};

const PayloadSchema = z
  .object({ role: ActorRoleSchema, sessionId: z.uuid(), expiresAt: z.number() })
  .strict();

const shared = globalThis as { __horizonSessionSecret?: string };

function secret(): string {
  const configured = process.env.HORIZON_SESSION_SECRET;
  if (configured) {
    if (configured.length < 32) {
      throw new Error("HORIZON_SESSION_SECRET must have at least 32 characters");
    }
    return configured;
  }
  // Single-process fallback: sessions end when the server restarts.
  return (shared.__horizonSessionSecret ??= randomBytes(32).toString("hex"));
}

const sign = (body: string) =>
  createHmac("sha256", secret()).update(body).digest("base64url");

export function createSessionToken(role: ActorRole, now = Date.now()): string {
  const body = Buffer.from(
    JSON.stringify({
      role,
      sessionId: randomUUID(),
      expiresAt: now + MAX_AGE_SECONDS * 1000,
    }),
  ).toString("base64url");
  return `${body}.${sign(body)}`;
}

/** Returns null for a missing, altered or expired cookie. */
export function readSessionToken(
  token: string | undefined,
  now = Date.now(),
): VerifiedViewerContext | null {
  const [body, signature, extra] = token?.split(".") ?? [];
  if (!body || !signature || extra !== undefined) {
    return null;
  }
  const expected = Buffer.from(sign(body));
  const actual = Buffer.from(signature);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    return null;
  }
  const payload = PayloadSchema.parse(
    JSON.parse(Buffer.from(body, "base64url").toString("utf8")),
  );
  if (payload.expiresAt <= now) {
    return null;
  }
  return createVerifiedServerViewer(
    {
      userId:
        payload.role === "owner"
          ? DEMO_MEMBERSHIP.ownerId
          : DEMO_MEMBERSHIP.lenderId,
      role: payload.role,
      caseId: DEMO_MEMBERSHIP.caseId,
      sessionId: payload.sessionId,
    },
    DEMO_MEMBERSHIP,
  );
}

export function getViewer(request: NextRequest): VerifiedViewerContext | null {
  return readSessionToken(request.cookies.get(SESSION_COOKIE)?.value);
}

export function requireViewer(request: NextRequest): VerifiedViewerContext {
  const viewer = getViewer(request);
  if (!viewer) {
    throw new HorizonApiError(
      "UNAUTHORIZED",
      "Choose a demo role before opening this case.",
    );
  }
  return viewer;
}

export function setSessionCookie(
  request: NextRequest,
  response: NextResponse,
  token: string | null,
): void {
  const protocol =
    request.headers.get("x-forwarded-proto") ?? request.nextUrl.protocol;
  response.cookies.set(SESSION_COOKIE, token ?? "", {
    httpOnly: true,
    sameSite: "lax",
    // Plain http is allowed so a phone can open the demo over the local network.
    secure: protocol.startsWith("https"),
    path: "/",
    maxAge: token ? MAX_AGE_SECONDS : 0,
  });
}
