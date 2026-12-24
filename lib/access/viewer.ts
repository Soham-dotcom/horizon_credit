import {
  type ActorRole,
  ActorRoleSchema,
  IdentifierSchema,
} from "@/lib/contracts";
import { HorizonApiError } from "./errors";

/**
 * Unforgeable module-private brand ensuring client-supplied objects can never
 * impersonate a server-verified viewer context.
 */
const SERVER_VIEWER_BRAND: unique symbol = Symbol(
  "HorizonVerifiedServerViewer",
);

export interface CaseMembership {
  readonly caseId: string;
  readonly ownerId: string;
  readonly lenderId: string;
}

export interface ServerSessionIdentity {
  readonly userId: string;
  readonly role: ActorRole;
  readonly caseId: string;
  readonly sessionId?: string;
}

export interface VerifiedViewerContext {
  readonly [SERVER_VIEWER_BRAND]: true;
  readonly userId: string;
  readonly role: ActorRole;
  readonly caseId: string;
  readonly sessionId?: string;
}

export function isVerifiedViewerContext(
  value: unknown,
): value is VerifiedViewerContext {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  return (
    (value as Record<PropertyKey, unknown>)[SERVER_VIEWER_BRAND] === true
  );
}

/**
 * Constructs a frozen, server-branded viewer context ONLY after validating
 * the authenticated server session against persisted case membership.
 * Never pass raw client request headers or body fields directly into this.
 */
export function createVerifiedServerViewer(
  session: ServerSessionIdentity,
  membership: CaseMembership,
): VerifiedViewerContext {
  const userIdResult = IdentifierSchema.safeParse(session.userId);
  const roleResult = ActorRoleSchema.safeParse(session.role);
  const caseIdResult = IdentifierSchema.safeParse(session.caseId);

  if (!userIdResult.success || !roleResult.success || !caseIdResult.success) {
    throw new HorizonApiError(
      "UNAUTHORIZED",
      "Invalid server session identity.",
    );
  }

  if (caseIdResult.data !== membership.caseId) {
    throw new HorizonApiError(
      "FORBIDDEN",
      "Session is not authorised for the requested case.",
    );
  }

  const expectedUserId =
    roleResult.data === "owner" ? membership.ownerId : membership.lenderId;
  if (userIdResult.data !== expectedUserId) {
    throw new HorizonApiError(
      "FORBIDDEN",
      "Authenticated user does not match case membership for this role.",
    );
  }

  return Object.freeze({
    [SERVER_VIEWER_BRAND]: true as const,
    userId: userIdResult.data,
    role: roleResult.data,
    caseId: caseIdResult.data,
    ...(session.sessionId !== undefined
      ? { sessionId: session.sessionId }
      : {}),
  });
}

/**
 * Verifies that a viewer passed into policy/projection functions was minted
 * on the server and still matches the target case membership.
 */
export function assertVerifiedViewer(
  viewer: unknown,
  membership: CaseMembership,
): asserts viewer is VerifiedViewerContext {
  if (!isVerifiedViewerContext(viewer)) {
    throw new HorizonApiError(
      "UNAUTHORIZED",
      "A verified server session is required for this operation.",
    );
  }

  if (viewer.caseId !== membership.caseId) {
    throw new HorizonApiError(
      "FORBIDDEN",
      "Viewer is not authorised to access this case.",
    );
  }

  const expectedUserId =
    viewer.role === "owner" ? membership.ownerId : membership.lenderId;
  if (viewer.userId !== expectedUserId) {
    throw new HorizonApiError(
      "FORBIDDEN",
      "Viewer identity does not match assigned case role.",
    );
  }
}

export function assertViewerRole(
  viewer: VerifiedViewerContext,
  requiredRole: ActorRole,
  actionDescription: string,
): void {
  if (viewer.role !== requiredRole) {
    throw new HorizonApiError(
      "FORBIDDEN",
      `Only the ${requiredRole} may ${actionDescription}.`,
    );
  }
}
