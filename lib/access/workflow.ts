import {
  type ActorRole,
  type ApplicationStatus,
  type CaseSnapshot,
  CHALLENGE_LOAN_PRINCIPAL_PAISE,
  ChallengeLoanTermsSchema,
  type CreateInformationRequestBody,
  type CreditDecision,
  CreditDecisionSchema,
  type DisclosureCategory,
  type InformationRequest,
  InformationRequestSchema,
  type IsoTimestamp,
  isValidApplicationTransition,
  type LoanApplication,
  LoanApplicationSchema,
  type RecordDecisionRequest,
  type RespondToRequestBody,
  type RevocationInvalidation,
  type SharingMutationRequest,
  type SubmitApplicationRequest,
  type TimelineEvent,
  TimelineEventSchema,
  type UpdateDraftTermsRequest,
} from "@/lib/contracts";
import { HorizonApiError } from "./errors";
import {
  assertApplicationRevisionMatch,
  assertScopeRevisionMatch,
  DISCLOSURE_DEPENDENCY_MAP,
  normalizeDisclosureCategories,
  planPermissionUpdate,
  resolveEffectiveLenderCategories,
} from "./permissions";
import {
  projectOwnerSharePreview,
  validateAuthorisedDecisionEvidence,
} from "./projection";
import {
  assertVerifiedViewer,
  assertViewerRole,
  type VerifiedViewerContext,
} from "./viewer";

export interface PolicyEvaluationContext {
  readonly now: IsoTimestamp;
  readonly nextEventId: string;
  readonly nextRequestId?: string;
  readonly nextDecisionId?: string;
}

export function assertValidApplicationTransition(
  from: ApplicationStatus,
  to: ApplicationStatus,
  actor: ActorRole,
): void {
  if (!isValidApplicationTransition(from, to, actor)) {
    throw new HorizonApiError(
      "INVALID_STATE_TRANSITION",
      `Transition from '${from}' to '${to}' is not permitted for role '${actor}'.`,
      {
        details: {
          currentStatus: from,
          attemptedStatus: to,
        },
      },
    );
  }
}

function hasExistingIdempotencyKey(
  application: LoanApplication,
  idempotencyKey: string | undefined,
): TimelineEvent | undefined {
  if (!idempotencyKey) {
    return undefined;
  }
  return application.timeline.find(
    (event) => event.idempotencyKey === idempotencyKey,
  );
}

/** Owner saves the draft rate and term. Submitted terms can never change. */
export function evaluateDraftTermsUpdate(
  viewer: VerifiedViewerContext,
  application: LoanApplication,
  input: UpdateDraftTermsRequest,
  meta: PolicyEvaluationContext,
): { readonly nextApplication: LoanApplication } {
  assertVerifiedViewer(viewer, {
    caseId: application.caseId,
    ownerId: application.ownerId,
    lenderId: application.lenderId,
  });
  assertViewerRole(viewer, "owner", "edit the loan terms");

  if (input.applicationId !== application.applicationId) {
    throw new HorizonApiError("NOT_FOUND", "Application not found.");
  }
  if (application.status !== "draft") {
    throw new HorizonApiError(
      "INVALID_STATE_TRANSITION",
      "Loan terms can only be edited before the application is submitted.",
      { details: { currentStatus: application.status } },
    );
  }
  assertApplicationRevisionMatch(
    input.expectedApplicationRevision,
    application.applicationRevision,
  );

  const terms = ChallengeLoanTermsSchema.parse(input.terms);
  if (
    terms.annualRateBps === application.terms.annualRateBps &&
    terms.termMonths === application.terms.termMonths
  ) {
    return { nextApplication: application };
  }

  const event = TimelineEventSchema.parse({
    eventId: meta.nextEventId,
    applicationId: application.applicationId,
    eventType: "terms_updated",
    actorRole: "owner",
    occurredAt: meta.now,
    fromStatus: "draft",
    toStatus: "draft",
    scopeRevision: application.scopeRevision,
  });

  return {
    nextApplication: LoanApplicationSchema.parse({
      ...application,
      terms,
      applicationRevision: application.applicationRevision + 1,
      timeline: [...application.timeline, event],
      updatedAt: meta.now,
    }),
  };
}

/**
 * Owner submits a draft application once (`draft -> submitted`).
 * Prevents duplicate submissions, rejects stale revisions, and records
 * the first submission timeline event atomically.
 */
export function evaluateApplicationSubmission(
  viewer: VerifiedViewerContext,
  application: LoanApplication,
  input: SubmitApplicationRequest,
  meta: PolicyEvaluationContext,
): {
  readonly nextApplication: LoanApplication;
  readonly event: TimelineEvent;
  readonly idempotentReplay: boolean;
} {
  assertVerifiedViewer(viewer, {
    caseId: application.caseId,
    ownerId: application.ownerId,
    lenderId: application.lenderId,
  });
  assertViewerRole(viewer, "owner", "submit the loan application");

  if (input.applicationId !== application.applicationId) {
    throw new HorizonApiError("NOT_FOUND", "Application not found.");
  }

  const existingEvent = hasExistingIdempotencyKey(
    application,
    input.idempotencyKey,
  );
  if (existingEvent && existingEvent.eventType === "application_submitted") {
    return {
      nextApplication: application,
      event: existingEvent,
      idempotentReplay: true,
    };
  }

  if (application.status !== "draft") {
    throw new HorizonApiError(
      "DUPLICATE_SUBMISSION",
      "Application has already been submitted and cannot be submitted again.",
      {
        details: {
          currentStatus: application.status,
          attemptedStatus: "submitted",
        },
      },
    );
  }

  assertApplicationRevisionMatch(
    input.expectedApplicationRevision,
    application.applicationRevision,
  );
  assertScopeRevisionMatch(
    input.expectedScopeRevision,
    application.scopeRevision,
  );
  assertValidApplicationTransition(application.status, "submitted", "owner");

  const termsResult = ChallengeLoanTermsSchema.safeParse(input.terms);
  if (!termsResult.success) {
    throw new HorizonApiError(
      "VALIDATION_ERROR",
      `Loan terms failed validation. Requested principal must be ${CHALLENGE_LOAN_PRINCIPAL_PAISE} paise (₹45,00,000) with editable rate (0–4,000 bps) and term (12–120 months).`,
      {
        fieldErrors: termsResult.error.issues.map((issue) => ({
          path: `terms.${issue.path.join(".")}`,
          message: issue.message,
        })),
      },
    );
  }

  const event = TimelineEventSchema.parse({
    eventId: meta.nextEventId,
    idempotencyKey: input.idempotencyKey,
    applicationId: application.applicationId,
    eventType: "application_submitted",
    actorRole: "owner",
    occurredAt: meta.now,
    fromStatus: "draft",
    toStatus: "submitted",
    scopeRevision: application.scopeRevision,
    visibleReason: "Loan application submitted for lender review.",
    affectedCategories: [...application.grantedCategories],
  });

  const nextApplication = LoanApplicationSchema.parse({
    ...application,
    terms: termsResult.data,
    status: "submitted",
    applicationRevision: application.applicationRevision + 1,
    timeline: [...application.timeline, event],
    updatedAt: meta.now,
  });

  return {
    nextApplication,
    event,
    idempotentReplay: false,
  };
}

/**
 * Lender transitions a submitted or owner-responded application into active review.
 */
export function evaluateStartLenderReview(
  viewer: VerifiedViewerContext,
  application: LoanApplication,
  expectedApplicationRevision: number,
  meta: PolicyEvaluationContext,
): {
  readonly nextApplication: LoanApplication;
  readonly event: TimelineEvent;
} {
  assertVerifiedViewer(viewer, {
    caseId: application.caseId,
    ownerId: application.ownerId,
    lenderId: application.lenderId,
  });
  assertViewerRole(viewer, "lender", "start lender review");

  assertApplicationRevisionMatch(
    expectedApplicationRevision,
    application.applicationRevision,
  );
  assertValidApplicationTransition(
    application.status,
    "under_review",
    "lender",
  );

  const event = TimelineEventSchema.parse({
    eventId: meta.nextEventId,
    applicationId: application.applicationId,
    eventType: "review_started",
    actorRole: "lender",
    occurredAt: meta.now,
    fromStatus: application.status,
    toStatus: "under_review",
    scopeRevision: application.scopeRevision,
    visibleReason: "Lender review started.",
  });

  const nextApplication = LoanApplicationSchema.parse({
    ...application,
    status: "under_review",
    applicationRevision: application.applicationRevision + 1,
    timeline: [...application.timeline, event],
    updatedAt: meta.now,
  });

  return { nextApplication, event };
}

/**
 * Evaluates owner sharing preview or confirmation (`POST /api/sharing`).
 * - Preview leaves persisted grants and revisions untouched.
 * - Confirm atomically bumps `scopeRevision`, applies cascading revocations,
 *   flags decision drafts on revocation, and records a timeline event.
 */
export function evaluateSharingMutation(
  viewer: VerifiedViewerContext,
  application: LoanApplication,
  snapshot: CaseSnapshot,
  input: SharingMutationRequest,
  meta: PolicyEvaluationContext,
): {
  readonly nextApplication: LoanApplication;
  readonly mode: "preview" | "confirm";
  readonly effectiveCategories: DisclosureCategory[];
  readonly addedCategories: DisclosureCategory[];
  readonly revokedCategories: DisclosureCategory[];
  readonly cascadedRemovals: DisclosureCategory[];
  readonly invalidation: RevocationInvalidation | null;
  readonly previewCase: ReturnType<typeof projectOwnerSharePreview>["previewCase"];
  readonly event: TimelineEvent | null;
} {
  assertVerifiedViewer(viewer, {
    caseId: application.caseId,
    ownerId: application.ownerId,
    lenderId: application.lenderId,
  });
  assertViewerRole(viewer, "owner", "manage disclosure permissions");

  if (input.applicationId !== application.applicationId) {
    throw new HorizonApiError("NOT_FOUND", "Application not found.");
  }

  if (input.mode === "confirm") {
    const existingEvent = hasExistingIdempotencyKey(
      application,
      input.idempotencyKey,
    );
    if (
      existingEvent &&
      (existingEvent.eventType === "sharing_updated" ||
        existingEvent.eventType === "sharing_revoked")
    ) {
      const currentPreview = projectOwnerSharePreview(
        viewer,
        application,
        snapshot,
        application.grantedCategories,
        true,
      );
      return {
        nextApplication: application,
        mode: "confirm",
        effectiveCategories: [...application.grantedCategories],
        addedCategories: [],
        revokedCategories: [],
        cascadedRemovals: [],
        invalidation: null,
        previewCase: currentPreview.previewCase,
        event: existingEvent,
      };
    }
  }

  const plan = planPermissionUpdate({
    currentCategories: application.grantedCategories,
    currentScopeRevision: application.scopeRevision,
    expectedScopeRevision: input.expectedScopeRevision,
    proposedCategories: input.categories,
    cascadeDependentRemovals: input.cascadeDependentRemovals,
  });

  const preview = projectOwnerSharePreview(
    viewer,
    application,
    snapshot,
    plan.effectiveCategories,
    input.cascadeDependentRemovals,
  );

  if (input.mode === "preview") {
    return {
      nextApplication: application,
      mode: "preview",
      effectiveCategories: plan.effectiveCategories,
      addedCategories: plan.addedCategories,
      revokedCategories: plan.revokedCategories,
      cascadedRemovals: plan.cascadedRemovals,
      invalidation: plan.invalidation,
      previewCase: preview.previewCase,
      event: null,
    };
  }

  if (!plan.changed) {
    return {
      nextApplication: application,
      mode: "confirm",
      effectiveCategories: plan.effectiveCategories,
      addedCategories: [],
      revokedCategories: [],
      cascadedRemovals: [],
      invalidation: null,
      previewCase: preview.previewCase,
      event: null,
    };
  }

  const isRevocation = plan.revokedCategories.length > 0;
  const affectedCategories = normalizeDisclosureCategories([
    ...plan.addedCategories,
    ...plan.revokedCategories,
  ]);

  const event = TimelineEventSchema.parse({
    eventId: meta.nextEventId,
    ...(input.idempotencyKey ? { idempotencyKey: input.idempotencyKey } : {}),
    applicationId: application.applicationId,
    eventType: isRevocation ? "sharing_revoked" : "sharing_updated",
    actorRole: "owner",
    occurredAt: meta.now,
    fromStatus: application.status,
    toStatus: application.status,
    scopeRevision: plan.nextScopeRevision,
    visibleReason:
      input.reason ??
      (isRevocation
        ? "Owner revoked one or more disclosure categories."
        : "Owner updated disclosure categories."),
    affectedCategories,
  });

  const nextApplication = LoanApplicationSchema.parse({
    ...application,
    scopeRevision: plan.nextScopeRevision,
    grantedCategories: plan.effectiveCategories,
    decisionDraftFlaggedForReview: isRevocation
      ? true
      : application.decisionDraftFlaggedForReview,
    timeline: [...application.timeline, event],
    updatedAt: meta.now,
  });

  return {
    nextApplication,
    mode: "confirm",
    effectiveCategories: plan.effectiveCategories,
    addedCategories: plan.addedCategories,
    revokedCategories: plan.revokedCategories,
    cascadedRemovals: plan.cascadedRemovals,
    invalidation: plan.invalidation,
    previewCase: {
      ...preview.previewCase,
      scopeRevision: nextApplication.scopeRevision,
    },
    event,
  };
}

/**
 * Lender requests a missing disclosure category or external evidence (`POST /api/requests`).
 * Prevents duplicate pending requests and rejects requests for already-shared categories.
 */
export function evaluateInformationRequestCreation(
  viewer: VerifiedViewerContext,
  application: LoanApplication,
  input: CreateInformationRequestBody,
  meta: PolicyEvaluationContext,
): {
  readonly nextApplication: LoanApplication;
  readonly request: InformationRequest;
  readonly event: TimelineEvent;
} {
  assertVerifiedViewer(viewer, {
    caseId: application.caseId,
    ownerId: application.ownerId,
    lenderId: application.lenderId,
  });
  assertViewerRole(viewer, "lender", "request additional information");

  if (input.applicationId !== application.applicationId) {
    throw new HorizonApiError("NOT_FOUND", "Application not found.");
  }

  const existingEvent = hasExistingIdempotencyKey(
    application,
    input.idempotencyKey,
  );
  if (
    existingEvent &&
    existingEvent.eventType === "information_requested" &&
    existingEvent.relatedRequestId
  ) {
    const existingReq = application.requests.find(
      (req) => req.requestId === existingEvent.relatedRequestId,
    );
    if (existingReq) {
      return {
        nextApplication: application,
        request: existingReq,
        event: existingEvent,
      };
    }
  }

  if (
    application.status !== "under_review" &&
    application.status !== "information_requested"
  ) {
    throw new HorizonApiError(
      "INVALID_STATE_TRANSITION",
      `Information may only be requested while application is 'under_review' or 'information_requested', not '${application.status}'.`,
      {
        details: {
          currentStatus: application.status,
          attemptedStatus: "information_requested",
        },
      },
    );
  }

  assertApplicationRevisionMatch(
    input.expectedApplicationRevision,
    application.applicationRevision,
  );
  assertScopeRevisionMatch(
    input.expectedScopeRevision,
    application.scopeRevision,
  );

  if (input.kind === "disclosure_category") {
    const effective = resolveEffectiveLenderCategories(
      application.grantedCategories,
    );
    if (effective.includes(input.category)) {
      throw new HorizonApiError(
        "DUPLICATE_SUBMISSION",
        `Disclosure category '${input.category}' is already shared.`,
      );
    }
    const duplicatePending = application.requests.some(
      (req) =>
        req.status === "pending" &&
        req.kind === "disclosure_category" &&
        req.category === input.category,
    );
    if (duplicatePending) {
      throw new HorizonApiError(
        "DUPLICATE_SUBMISSION",
        `A pending request already exists for disclosure category '${input.category}'.`,
      );
    }
  } else {
    const normalizedTopic = input.externalTopic.trim().toLowerCase();
    const duplicatePending = application.requests.some(
      (req) =>
        req.status === "pending" &&
        req.kind === "external_evidence" &&
        req.externalTopic?.toLowerCase() === normalizedTopic,
    );
    if (duplicatePending) {
      throw new HorizonApiError(
        "DUPLICATE_SUBMISSION",
        `A pending external evidence request already exists for '${input.externalTopic}'.`,
      );
    }
  }

  const requestId = meta.nextRequestId ?? `${meta.nextEventId}-req`;
  const request = InformationRequestSchema.parse({
    requestId,
    applicationId: application.applicationId,
    kind: input.kind,
    ...(input.kind === "disclosure_category"
      ? { category: input.category }
      : { externalTopic: input.externalTopic }),
    reason: input.reason,
    status: "pending",
    requestedBy: "lender",
    requestedAt: meta.now,
    requestedAtScopeRevision: application.scopeRevision,
  });

  const event = TimelineEventSchema.parse({
    eventId: meta.nextEventId,
    idempotencyKey: input.idempotencyKey,
    applicationId: application.applicationId,
    eventType: "information_requested",
    actorRole: "lender",
    occurredAt: meta.now,
    fromStatus: application.status,
    toStatus: "information_requested",
    scopeRevision: application.scopeRevision,
    visibleReason: input.reason,
    relatedRequestId: request.requestId,
    affectedCategories:
      input.kind === "disclosure_category" ? [input.category] : [],
  });

  const nextApplication = LoanApplicationSchema.parse({
    ...application,
    status: "information_requested",
    applicationRevision: application.applicationRevision + 1,
    requests: [...application.requests, request],
    timeline: [...application.timeline, event],
    updatedAt: meta.now,
  });

  return { nextApplication, request, event };
}

/**
 * Owner responds (`approve` or `decline`) to an individual pending request (`PATCH /api/requests/{id}`).
 * - Declining leaves existing grants completely intact and NEVER declines the loan.
 * - Multiple pending requests resolve independently; status transitions to
 *   `owner_responded` once no pending requests remain (or stays `information_requested`
 *   while other requests remain pending).
 */
export function evaluateInformationRequestResponse(
  viewer: VerifiedViewerContext,
  application: LoanApplication,
  requestId: string,
  input: RespondToRequestBody,
  meta: PolicyEvaluationContext,
): {
  readonly nextApplication: LoanApplication;
  readonly request: InformationRequest;
  readonly pendingRequestCount: number;
  readonly event: TimelineEvent;
} {
  assertVerifiedViewer(viewer, {
    caseId: application.caseId,
    ownerId: application.ownerId,
    lenderId: application.lenderId,
  });
  assertViewerRole(viewer, "owner", "respond to an information request");

  if (input.applicationId !== application.applicationId) {
    throw new HorizonApiError("NOT_FOUND", "Application not found.");
  }

  const existingEvent = hasExistingIdempotencyKey(
    application,
    input.idempotencyKey,
  );
  if (
    existingEvent &&
    (existingEvent.eventType === "request_approved" ||
      existingEvent.eventType === "request_declined") &&
    existingEvent.relatedRequestId === requestId
  ) {
    const resolvedReq = application.requests.find(
      (req) => req.requestId === requestId,
    );
    if (resolvedReq) {
      return {
        nextApplication: application,
        request: resolvedReq,
        pendingRequestCount: application.requests.filter(
          (req) => req.status === "pending",
        ).length,
        event: existingEvent,
      };
    }
  }

  if (application.status !== "information_requested") {
    throw new HorizonApiError(
      "INVALID_STATE_TRANSITION",
      `Owner may only respond to requests while application is 'information_requested', not '${application.status}'.`,
      {
        details: {
          currentStatus: application.status,
          attemptedStatus: "owner_responded",
        },
      },
    );
  }

  assertApplicationRevisionMatch(
    input.expectedApplicationRevision,
    application.applicationRevision,
  );
  assertScopeRevisionMatch(
    input.expectedScopeRevision,
    application.scopeRevision,
  );

  const reqIdx = application.requests.findIndex(
    (req) => req.requestId === requestId,
  );
  if (reqIdx === -1) {
    throw new HorizonApiError("NOT_FOUND", "Information request not found.");
  }

  const targetRequest = application.requests[reqIdx]!;
  if (targetRequest.status !== "pending") {
    throw new HorizonApiError(
      "DUPLICATE_SUBMISSION",
      "Information request has already been resolved.",
    );
  }

  let nextCategories = [...application.grantedCategories];
  let nextScopeRevision = application.scopeRevision;
  let affectedCategories: DisclosureCategory[] = [];

  if (
    input.decision === "approve" &&
    targetRequest.kind === "disclosure_category" &&
    targetRequest.category
  ) {
    const requestedCategory = targetRequest.category;
    const missingDeps = DISCLOSURE_DEPENDENCY_MAP[requestedCategory].filter(
      (dep) => !nextCategories.includes(dep),
    );

    if (missingDeps.length > 0 && !input.alsoGrantRequiredDependencies) {
      throw new HorizonApiError(
        "DEPENDENCY_VIOLATION",
        `Approving '${requestedCategory}' also requires sharing ${missingDeps.join(", ")}. Confirm explicitly with alsoGrantRequiredDependencies.`,
        {
          details: {
            requiredCategory: missingDeps[0],
            missingCategories: missingDeps,
          },
        },
      );
    }

    const plan = planPermissionUpdate({
      currentCategories: nextCategories,
      currentScopeRevision: application.scopeRevision,
      expectedScopeRevision: input.expectedScopeRevision,
      proposedCategories: [
        ...nextCategories,
        ...missingDeps,
        requestedCategory,
      ],
      cascadeDependentRemovals: false,
    });

    nextCategories = plan.effectiveCategories;
    nextScopeRevision = plan.nextScopeRevision;
    affectedCategories = plan.addedCategories;
  }

  const updatedRequest = InformationRequestSchema.parse({
    ...targetRequest,
    status: input.decision === "approve" ? "approved" : "declined",
    respondedBy: "owner",
    respondedAt: meta.now,
    ...(input.responseNote ? { responseNote: input.responseNote } : {}),
    resolvedScopeRevision: nextScopeRevision,
  });

  const nextRequests = application.requests.map((req, idx) =>
    idx === reqIdx ? updatedRequest : req,
  );
  const pendingRequestCount = nextRequests.filter(
    (req) => req.status === "pending",
  ).length;
  const nextStatus: ApplicationStatus =
    pendingRequestCount === 0 ? "owner_responded" : "information_requested";

  const event = TimelineEventSchema.parse({
    eventId: meta.nextEventId,
    idempotencyKey: input.idempotencyKey,
    applicationId: application.applicationId,
    eventType:
      input.decision === "approve" ? "request_approved" : "request_declined",
    actorRole: "owner",
    occurredAt: meta.now,
    fromStatus: application.status,
    toStatus: nextStatus,
    scopeRevision: nextScopeRevision,
    visibleReason:
      input.responseNote ??
      (input.decision === "approve"
        ? "Owner approved the requested information."
        : "Owner declined the request; existing permissions remain unchanged."),
    relatedRequestId: updatedRequest.requestId,
    affectedCategories,
  });

  const nextApplication = LoanApplicationSchema.parse({
    ...application,
    status: nextStatus,
    applicationRevision: application.applicationRevision + 1,
    scopeRevision: nextScopeRevision,
    grantedCategories: nextCategories,
    requests: nextRequests,
    timeline: [...application.timeline, event],
    updatedAt: meta.now,
  });

  return {
    nextApplication,
    request: updatedRequest,
    pendingRequestCount,
    event,
  };
}

/**
 * Lender records a human credit decision (`approved`, `conditional`, or `declined`).
 * - Allowed ONLY from `under_review` with NO unresolved pending requests.
 * - Validates supportingEvidence strictly against trusted, authorised server-side
 *   evidence derived from the verified CaseSnapshot.
 * - Enforces stale revision checks, conditional conditions, and explicit rationale
 *   after a disclosure refusal.
 */
export function evaluateCreditDecision(
  viewer: VerifiedViewerContext,
  application: LoanApplication,
  snapshot: CaseSnapshot,
  input: RecordDecisionRequest,
  meta: PolicyEvaluationContext,
): {
  readonly nextApplication: LoanApplication;
  readonly decision: CreditDecision;
  readonly event: TimelineEvent;
} {
  assertVerifiedViewer(viewer, {
    caseId: application.caseId,
    ownerId: application.ownerId,
    lenderId: application.lenderId,
  });
  assertViewerRole(viewer, "lender", "record a credit decision");

  if (input.applicationId !== application.applicationId) {
    throw new HorizonApiError("NOT_FOUND", "Application not found.");
  }
  if (snapshot.caseId !== application.caseId) {
    throw new HorizonApiError(
      "FORBIDDEN",
      "Snapshot caseId does not match the target application.",
    );
  }

  const existingEvent = hasExistingIdempotencyKey(
    application,
    input.idempotencyKey,
  );
  if (
    existingEvent &&
    existingEvent.eventType === "decision_recorded" &&
    application.decision !== null
  ) {
    return {
      nextApplication: application,
      decision: application.decision,
      event: existingEvent,
    };
  }

  if (application.status !== "under_review") {
    throw new HorizonApiError(
      "INVALID_STATE_TRANSITION",
      `Final credit decisions are permitted only from 'under_review', not '${application.status}'.`,
      {
        details: {
          currentStatus: application.status,
          attemptedStatus: input.outcome,
        },
      },
    );
  }

  if (application.requests.some((req) => req.status === "pending")) {
    throw new HorizonApiError(
      "INVALID_STATE_TRANSITION",
      "Final credit decision cannot be recorded while unresolved information requests remain pending.",
      {
        details: {
          currentStatus: application.status,
          attemptedStatus: input.outcome,
        },
      },
    );
  }

  assertValidApplicationTransition(application.status, input.outcome, "lender");
  assertApplicationRevisionMatch(
    input.expectedApplicationRevision,
    application.applicationRevision,
  );
  assertScopeRevisionMatch(
    input.expectedScopeRevision,
    application.scopeRevision,
  );

  const hasDeclinedDisclosureRequest = application.requests.some(
    (req) => req.status === "declined",
  );

  if (hasDeclinedDisclosureRequest && !input.refusalRationale) {
    throw new HorizonApiError(
      "VALIDATION_ERROR",
      "A credit decision made after an owner declined a disclosure request requires an explicit human refusalRationale.",
      {
        fieldErrors: [
          {
            path: "refusalRationale",
            message: "Explicit rationale is required after a disclosure refusal.",
          },
        ],
      },
    );
  }

  const permittedEvidence = validateAuthorisedDecisionEvidence(
    input.supportingEvidence,
    snapshot,
    application.grantedCategories,
  );

  const decisionId = meta.nextDecisionId ?? `${meta.nextEventId}-dec`;
  const decisionResult = CreditDecisionSchema.safeParse({
    decisionId,
    applicationId: application.applicationId,
    outcome: input.outcome,
    ownerVisibleReason: input.ownerVisibleReason,
    ...(input.privateNote !== undefined
      ? { privateNote: input.privateNote }
      : {}),
    conditions: input.conditions,
    nextActionForOwner: input.nextActionForOwner,
    supportingEvidence: permittedEvidence,
    decidedBy: "lender",
    decidedAt: meta.now,
    decidedAtScopeRevision: application.scopeRevision,
    madeAfterDisclosureRefusal: hasDeclinedDisclosureRequest,
    ...(input.refusalRationale !== undefined
      ? { refusalRationale: input.refusalRationale }
      : {}),
    draftInvalidated: false,
  });

  if (!decisionResult.success) {
    throw new HorizonApiError(
      "VALIDATION_ERROR",
      "Credit decision payload failed validation.",
      {
        fieldErrors: decisionResult.error.issues.map((issue) => ({
          path: issue.path.join(".") || "decision",
          message: issue.message,
        })),
      },
    );
  }

  const decision = decisionResult.data;

  const event = TimelineEventSchema.parse({
    eventId: meta.nextEventId,
    idempotencyKey: input.idempotencyKey,
    applicationId: application.applicationId,
    eventType: "decision_recorded",
    actorRole: "lender",
    occurredAt: meta.now,
    fromStatus: application.status,
    toStatus: decision.outcome,
    scopeRevision: application.scopeRevision,
    visibleReason: decision.ownerVisibleReason,
    ...(decision.privateNote !== undefined
      ? {
          privateNote: decision.privateNote,
          privateNoteAuthorRole: "lender" as const,
        }
      : {}),
  });

  const nextApplication = LoanApplicationSchema.parse({
    ...application,
    status: decision.outcome,
    applicationRevision: application.applicationRevision + 1,
    decision,
    decisionDraftFlaggedForReview: false,
    timeline: [...application.timeline, event],
    updatedAt: meta.now,
  });

  return { nextApplication, decision, event };
}
