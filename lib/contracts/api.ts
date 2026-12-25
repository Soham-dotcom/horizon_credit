import { z } from "zod";
import {
  EvidenceRefSchema,
  ValidationWarningSchema,
} from "./evidence";
import {
  AgeBandKeySchema,
  InvoiceRecordSchema,
} from "./invoices";
import {
  BasisPointsSchema,
  createDisclosableValueSchema,
  DisclosureCategorySchema,
  IdentifierSchema,
  MonthKeySchema,
  NonNegativePaiseSchema,
  ReportingPeriodSchema,
  SignedPaiseSchema,
  SnapshotVersionSchema,
} from "./primitives";
import {
  CustomerSummarySchema,
  DebtSummarySchema,
  MonthlyCashFlowRecordSchema,
  MonthlySalesRecordSchema,
} from "./snapshot";
import {
  ActorRoleSchema,
  ApplicationRevisionSchema,
  ApplicationStatusSchema,
  CHALLENGE_LOAN_PRINCIPAL_PAISE,
  ChallengeLoanTermsSchema,
  CreditDecisionSchema,
  DecisionOutcomeSchema,
  InformationRequestSchema,
  OwnerVisibleCreditDecisionSchema,
  ScopeRevisionSchema,
  VisibleTimelineEventSchema,
} from "./workflow";

export const API_ERROR_CODES = [
  "UNAUTHORIZED",
  "FORBIDDEN",
  "CATEGORY_NOT_SHARED",
  "NOT_FOUND",
  "VALIDATION_ERROR",
  "STALE_REVISION",
  "DUPLICATE_SUBMISSION",
  "INVALID_STATE_TRANSITION",
  "DEPENDENCY_VIOLATION",
  "DATA_UNAVAILABLE",
  "INTERNAL_ERROR",
] as const;

export const ApiErrorCodeSchema = z.enum(API_ERROR_CODES);
export type ApiErrorCode = z.infer<typeof ApiErrorCodeSchema>;

export const ApiFieldErrorSchema = z.object({
  path: z.string().min(1),
  message: z.string().min(1),
});
export type ApiFieldError = z.infer<typeof ApiFieldErrorSchema>;

export const ApiErrorDetailsSchema = z
  .object({
    requiredCategory: DisclosureCategorySchema.optional(),
    missingCategories: z.array(DisclosureCategorySchema).optional(),
    expectedScopeRevision: ScopeRevisionSchema.optional(),
    currentScopeRevision: ScopeRevisionSchema.optional(),
    expectedApplicationRevision: ApplicationRevisionSchema.optional(),
    currentApplicationRevision: ApplicationRevisionSchema.optional(),
    currentStatus: ApplicationStatusSchema.optional(),
    attemptedStatus: ApplicationStatusSchema.optional(),
  })
  .strict();
export type ApiErrorDetails = z.infer<typeof ApiErrorDetailsSchema>;

export const ApiErrorResponseSchema = z
  .object({
    ok: z.literal(false),
    error: z
      .object({
        code: ApiErrorCodeSchema,
        message: z.string().min(1),
        retryable: z.boolean().default(false),
        fieldErrors: z.array(ApiFieldErrorSchema).optional(),
        details: ApiErrorDetailsSchema.optional(),
      })
      .strict(),
  })
  .strict();
export type ApiErrorResponse = z.infer<typeof ApiErrorResponseSchema>;

export function createApiSuccessResponseSchema<TSchema extends z.ZodTypeAny>(
  dataSchema: TSchema,
) {
  return z
    .object({
      ok: z.literal(true),
      data: dataSchema,
    })
    .strict();
}

// ---------------------------------------------------------------------------
// Projected Case View Contracts (GET /api/case & POST /api/sharing preview)
// ---------------------------------------------------------------------------

export const ProjectedMonthlySalesSectionSchema = z.object({
  months: z.array(MonthlySalesRecordSchema),
  annualNetSalesPaise: NonNegativePaiseSchema,
  includesBuyerBreakdown: z.boolean(),
});
export type ProjectedMonthlySalesSection = z.infer<
  typeof ProjectedMonthlySalesSectionSchema
>;

/**
 * Buyer concentration disclosure per PROJECT-PLAN.md §6:
 * ONLY combined share of the three largest buyers (no rupee totals,
 * no customer counts, no identities, and no individual shares).
 */
export const ProjectedBuyerConcentrationSectionSchema = z
  .object({
    topThreeShareBps: BasisPointsSchema.nullable(),
  })
  .strict();
export type ProjectedBuyerConcentrationSection = z.infer<
  typeof ProjectedBuyerConcentrationSectionSchema
>;

export const AgeBandAggregateSchema = z
  .object({
    band: AgeBandKeySchema,
    billCount: z.number().int().min(0),
    outstandingPaise: NonNegativePaiseSchema,
  })
  .strict();
export type AgeBandAggregate = z.infer<typeof AgeBandAggregateSchema>;

/**
 * Unpaid bills disclosure per PROJECT-PLAN.md §6:
 * ONLY outstanding total, open bill count, and ageing bands
 * (no gross billed sales totals, no total received cash, no bill IDs, no customer identities).
 */
export const ProjectedUnpaidBillsSectionSchema = z
  .object({
    totalOutstandingPaise: NonNegativePaiseSchema,
    openInvoiceCount: z.number().int().min(0),
    ageBands: z.array(AgeBandAggregateSchema),
  })
  .strict();
export type ProjectedUnpaidBillsSection = z.infer<
  typeof ProjectedUnpaidBillsSectionSchema
>;

export const ProjectedCustomerDetailsSectionSchema = z.object({
  customers: z.array(CustomerSummarySchema),
});
export type ProjectedCustomerDetailsSection = z.infer<
  typeof ProjectedCustomerDetailsSectionSchema
>;

export const ProjectedDebtAndCashSectionSchema = z.object({
  debt: DebtSummarySchema,
  monthlyCash: z.array(MonthlyCashFlowRecordSchema),
  closingCashPaise: SignedPaiseSchema,
});
export type ProjectedDebtAndCashSection = z.infer<
  typeof ProjectedDebtAndCashSectionSchema
>;

export const ProjectedInvoiceEvidenceSectionSchema = z.object({
  invoices: z.array(InvoiceRecordSchema),
});
export type ProjectedInvoiceEvidenceSection = z.infer<
  typeof ProjectedInvoiceEvidenceSectionSchema
>;

export const AuthorizedCaseSectionsSchema = z
  .object({
    monthlySales: createDisclosableValueSchema(
      ProjectedMonthlySalesSectionSchema,
    ),
    buyerConcentration: createDisclosableValueSchema(
      ProjectedBuyerConcentrationSectionSchema,
    ),
    unpaidBills: createDisclosableValueSchema(
      ProjectedUnpaidBillsSectionSchema,
    ),
    customerDetail: createDisclosableValueSchema(
      ProjectedCustomerDetailsSectionSchema,
    ),
    debtAndCash: createDisclosableValueSchema(
      ProjectedDebtAndCashSectionSchema,
    ),
    invoiceEvidence: createDisclosableValueSchema(
      ProjectedInvoiceEvidenceSectionSchema,
    ),
  })
  .strict();
export type AuthorizedCaseSections = z.infer<
  typeof AuthorizedCaseSectionsSchema
>;

export const AuthorizedCaseViewSchema = z
  .object({
    caseId: IdentifierSchema,
    businessName: z.string().min(1),
    purpose: z.string().min(1),
    requestedPrincipalPaise: z.literal(CHALLENGE_LOAN_PRINCIPAL_PAISE),
    reportingPeriod: ReportingPeriodSchema,
    snapshotVersion: SnapshotVersionSchema,
    viewerRole: ActorRoleSchema,
    isOwnerPreview: z.boolean(),
    applicationStatus: ApplicationStatusSchema,
    scopeRevision: ScopeRevisionSchema,
    grantedCategories: z.array(DisclosureCategorySchema),
    withheldCategories: z.array(DisclosureCategorySchema),
    pendingRequestCount: z.number().int().min(0),
    sections: AuthorizedCaseSectionsSchema,
    warnings: z.array(ValidationWarningSchema),
  })
  .strict();
export type AuthorizedCaseView = z.infer<typeof AuthorizedCaseViewSchema>;

/**
 * GET /api/case — viewer role and permissions are always resolved server-side.
 */
export const GetCaseQuerySchema = z
  .object({
    caseId: IdentifierSchema.optional(),
  })
  .strict();
export type GetCaseQuery = z.infer<typeof GetCaseQuerySchema>;

export const GetCaseResponseSchema = createApiSuccessResponseSchema(
  AuthorizedCaseViewSchema,
);
export type GetCaseResponse = z.infer<typeof GetCaseResponseSchema>;

// ---------------------------------------------------------------------------
// POST /api/loan/replay
// ---------------------------------------------------------------------------

export const LoanReplayRequestSchema = z
  .object({
    caseId: IdentifierSchema,
    scenario: ChallengeLoanTermsSchema,
    expectedScopeRevision: ScopeRevisionSchema.optional(),
  })
  .strict();
export type LoanReplayRequest = z.infer<typeof LoanReplayRequestSchema>;

export const LoanReplayMonthSchema = z
  .object({
    month: MonthKeySchema,
    recordedClosingCashPaise: SignedPaiseSchema,
    cumulativeNewEmiPaise: NonNegativePaiseSchema,
    adjustedClosingCashPaise: SignedPaiseSchema,
  })
  .strict();
export type LoanReplayMonth = z.infer<typeof LoanReplayMonthSchema>;

export const LoanReplayResultSchema = z
  .object({
    caseId: IdentifierSchema,
    scopeRevision: ScopeRevisionSchema,
    scenario: ChallengeLoanTermsSchema,
    monthlyEmiPaise: NonNegativePaiseSchema,
    months: createDisclosableValueSchema(z.array(LoanReplayMonthSchema)),
    weakestMonth: createDisclosableValueSchema(LoanReplayMonthSchema),
    historicalCoverageRatioX100: createDisclosableValueSchema(
      z.number().int().min(0),
    ),
    assumptions: z.array(z.string().min(1)),
    warnings: z.array(ValidationWarningSchema),
    evidence: z.array(EvidenceRefSchema),
  })
  .strict();
export type LoanReplayResult = z.infer<typeof LoanReplayResultSchema>;

export const LoanReplayResponseSchema = createApiSuccessResponseSchema(
  LoanReplayResultSchema,
);
export type LoanReplayResponse = z.infer<typeof LoanReplayResponseSchema>;

// ---------------------------------------------------------------------------
// GET /api/application & POST /api/application
// ---------------------------------------------------------------------------

export const ProjectedApplicationViewSchema = z
  .object({
    applicationId: IdentifierSchema,
    caseId: IdentifierSchema,
    purpose: z.string().min(1),
    terms: ChallengeLoanTermsSchema,
    status: ApplicationStatusSchema,
    viewerRole: ActorRoleSchema,
    applicationRevision: ApplicationRevisionSchema,
    scopeRevision: ScopeRevisionSchema,
    grantedCategories: z.array(DisclosureCategorySchema),
    withheldCategories: z.array(DisclosureCategorySchema),
    pendingRequests: z.array(InformationRequestSchema),
    resolvedRequests: z.array(InformationRequestSchema),
    decision: z
      .union([CreditDecisionSchema, OwnerVisibleCreditDecisionSchema])
      .nullable(),
    decisionDraftFlaggedForReview: z.boolean().optional(),
    timeline: z.array(VisibleTimelineEventSchema),
    nextActionRole: ActorRoleSchema.nullable(),
    updatedAt: z.string().min(1),
  })
  .strict();
export type ProjectedApplicationView = z.infer<
  typeof ProjectedApplicationViewSchema
>;

export const GetApplicationResponseSchema = createApiSuccessResponseSchema(
  ProjectedApplicationViewSchema,
);
export type GetApplicationResponse = z.infer<
  typeof GetApplicationResponseSchema
>;

export const SubmitApplicationRequestSchema = z
  .object({
    applicationId: IdentifierSchema,
    terms: ChallengeLoanTermsSchema,
    expectedApplicationRevision: ApplicationRevisionSchema,
    expectedScopeRevision: ScopeRevisionSchema,
    idempotencyKey: IdentifierSchema,
  })
  .strict();
export type SubmitApplicationRequest = z.infer<
  typeof SubmitApplicationRequestSchema
>;

export const SubmitApplicationResponseSchema = createApiSuccessResponseSchema(
  z
    .object({
      application: ProjectedApplicationViewSchema,
      event: VisibleTimelineEventSchema,
    })
    .strict(),
);
export type SubmitApplicationResponse = z.infer<
  typeof SubmitApplicationResponseSchema
>;

/** PATCH /api/application — owner saves draft rate and term before submitting. */
export const UpdateDraftTermsRequestSchema = z
  .object({
    applicationId: IdentifierSchema,
    terms: ChallengeLoanTermsSchema,
    expectedApplicationRevision: ApplicationRevisionSchema,
  })
  .strict();
export type UpdateDraftTermsRequest = z.infer<
  typeof UpdateDraftTermsRequestSchema
>;

/** POST /api/application/review — lender starts or resumes the review. */
export const StartReviewRequestSchema = z
  .object({
    applicationId: IdentifierSchema,
    expectedApplicationRevision: ApplicationRevisionSchema,
  })
  .strict();
export type StartReviewRequest = z.infer<typeof StartReviewRequestSchema>;

// ---------------------------------------------------------------------------
// /api/session (demo role choice, not real authentication)
// ---------------------------------------------------------------------------

export const StartDemoSessionRequestSchema = z
  .object({ role: ActorRoleSchema })
  .strict();
export type StartDemoSessionRequest = z.infer<
  typeof StartDemoSessionRequestSchema
>;

export const DemoSessionResponseSchema = createApiSuccessResponseSchema(
  z.object({ role: ActorRoleSchema.nullable() }).strict(),
);
export type DemoSessionResponse = z.infer<typeof DemoSessionResponseSchema>;

// ---------------------------------------------------------------------------
// POST /api/sharing (preview or confirm)
// ---------------------------------------------------------------------------

export const SharingMutationRequestSchema = z
  .object({
    applicationId: IdentifierSchema,
    mode: z.enum(["preview", "confirm"]),
    categories: z.array(DisclosureCategorySchema),
    expectedScopeRevision: ScopeRevisionSchema,
    cascadeDependentRemovals: z.boolean().default(true),
    reason: z.string().trim().min(1).max(1000).optional(),
    idempotencyKey: IdentifierSchema.optional(),
  })
  .strict();
export type SharingMutationRequest = z.infer<
  typeof SharingMutationRequestSchema
>;

export const RevocationInvalidationSchema = z
  .object({
    invalidateCachedAnswers: z.boolean(),
    invalidateEvidenceLinks: z.boolean(),
    invalidateSummaries: z.boolean(),
    flagDecisionDraftsForReview: z.boolean(),
    revokedCategories: z.array(DisclosureCategorySchema),
    cascadedRemovals: z.array(DisclosureCategorySchema),
    revocationNotice: z.string().min(1),
  })
  .strict();
export type RevocationInvalidation = z.infer<
  typeof RevocationInvalidationSchema
>;

export const SharingMutationResultSchema = z
  .object({
    mode: z.enum(["preview", "confirm"]),
    scopeRevision: ScopeRevisionSchema,
    effectiveCategories: z.array(DisclosureCategorySchema),
    addedCategories: z.array(DisclosureCategorySchema),
    revokedCategories: z.array(DisclosureCategorySchema),
    cascadedRemovals: z.array(DisclosureCategorySchema),
    invalidation: RevocationInvalidationSchema.nullable(),
    previewCase: AuthorizedCaseViewSchema,
    event: VisibleTimelineEventSchema.nullable(),
  })
  .strict();
export type SharingMutationResult = z.infer<typeof SharingMutationResultSchema>;

export const SharingMutationResponseSchema = createApiSuccessResponseSchema(
  SharingMutationResultSchema,
);
export type SharingMutationResponse = z.infer<
  typeof SharingMutationResponseSchema
>;

// ---------------------------------------------------------------------------
// POST /api/requests & PATCH /api/requests/{id}
// ---------------------------------------------------------------------------

export const CreateInformationRequestBodySchema = z
  .discriminatedUnion("kind", [
    z
      .object({
        applicationId: IdentifierSchema,
        kind: z.literal("disclosure_category"),
        category: DisclosureCategorySchema,
        reason: z.string().trim().min(10).max(1000),
        expectedApplicationRevision: ApplicationRevisionSchema,
        expectedScopeRevision: ScopeRevisionSchema,
        idempotencyKey: IdentifierSchema,
      })
      .strict(),
    z
      .object({
        applicationId: IdentifierSchema,
        kind: z.literal("external_evidence"),
        externalTopic: z.string().trim().min(3).max(200),
        reason: z.string().trim().min(10).max(1000),
        expectedApplicationRevision: ApplicationRevisionSchema,
        expectedScopeRevision: ScopeRevisionSchema,
        idempotencyKey: IdentifierSchema,
      })
      .strict(),
  ]);
export type CreateInformationRequestBody = z.infer<
  typeof CreateInformationRequestBodySchema
>;

export const CreateInformationRequestResponseSchema =
  createApiSuccessResponseSchema(
    z
      .object({
        request: InformationRequestSchema,
        applicationStatus: ApplicationStatusSchema,
        applicationRevision: ApplicationRevisionSchema,
        // 0 when a retried create arrives after the owner has answered.
        pendingRequestCount: z.number().int().min(0),
        event: VisibleTimelineEventSchema,
      })
      .strict(),
  );
export type CreateInformationRequestResponse = z.infer<
  typeof CreateInformationRequestResponseSchema
>;

export const RespondToRequestParamsSchema = z
  .object({
    id: IdentifierSchema,
  })
  .strict();
export type RespondToRequestParams = z.infer<
  typeof RespondToRequestParamsSchema
>;

export const RespondToRequestBodySchema = z
  .object({
    applicationId: IdentifierSchema,
    decision: z.enum(["approve", "decline"]),
    expectedApplicationRevision: ApplicationRevisionSchema,
    expectedScopeRevision: ScopeRevisionSchema,
    alsoGrantRequiredDependencies: z.boolean().default(false),
    responseNote: z.string().trim().min(1).max(1000).optional(),
    idempotencyKey: IdentifierSchema,
  })
  .strict();
export type RespondToRequestBody = z.infer<typeof RespondToRequestBodySchema>;

export const RespondToRequestResponseSchema = createApiSuccessResponseSchema(
  z
    .object({
      request: InformationRequestSchema,
      applicationStatus: ApplicationStatusSchema,
      applicationRevision: ApplicationRevisionSchema,
      scopeRevision: ScopeRevisionSchema,
      grantedCategories: z.array(DisclosureCategorySchema),
      pendingRequestCount: z.number().int().min(0),
      event: VisibleTimelineEventSchema,
    })
    .strict(),
);
export type RespondToRequestResponse = z.infer<
  typeof RespondToRequestResponseSchema
>;

// ---------------------------------------------------------------------------
// POST /api/decision
// ---------------------------------------------------------------------------

export const RecordDecisionRequestSchema = z
  .object({
    applicationId: IdentifierSchema,
    outcome: DecisionOutcomeSchema,
    ownerVisibleReason: z.string().trim().min(10).max(2000),
    privateNote: z.string().trim().min(1).max(2000).optional(),
    conditions: z.array(z.string().trim().min(1).max(500)).default([]),
    nextActionForOwner: z.string().trim().min(1).max(500),
    supportingEvidence: z.array(EvidenceRefSchema).default([]),
    refusalRationale: z.string().trim().min(10).max(1000).optional(),
    expectedApplicationRevision: ApplicationRevisionSchema,
    expectedScopeRevision: ScopeRevisionSchema,
    idempotencyKey: IdentifierSchema,
  })
  .strict();
export type RecordDecisionRequest = z.infer<typeof RecordDecisionRequestSchema>;

export const RecordDecisionResponseSchema = createApiSuccessResponseSchema(
  z
    .object({
      decision: CreditDecisionSchema,
      applicationStatus: DecisionOutcomeSchema,
      applicationRevision: ApplicationRevisionSchema,
      event: VisibleTimelineEventSchema,
    })
    .strict(),
);
export type RecordDecisionResponse = z.infer<
  typeof RecordDecisionResponseSchema
>;

// ---------------------------------------------------------------------------
// POST /api/ask
// ---------------------------------------------------------------------------

export const ASK_SCREEN_CONTEXTS = [
  "home",
  "collections",
  "sales",
  "loan",
  "application",
  "share",
  "review",
] as const;
export const AskScreenContextSchema = z.enum(ASK_SCREEN_CONTEXTS);
export type AskScreenContext = z.infer<typeof AskScreenContextSchema>;

export const AskHorizonRequestSchema = z
  .object({
    caseId: IdentifierSchema,
    question: z.string().trim().min(1).max(1000),
    locale: z.enum(["en", "hi", "mr"]).default("en"),
    screenContext: AskScreenContextSchema.optional(),
    expectedScopeRevision: ScopeRevisionSchema.optional(),
    conversationId: IdentifierSchema.optional(),
  })
  .strict();
export type AskHorizonRequest = z.infer<typeof AskHorizonRequestSchema>;

export const AskHorizonResultSchema = z
  .object({
    status: z.enum([
      "answered",
      "access_blocked",
      "unsupported_cause",
      "fallback_deterministic",
    ]),
    scopeRevision: ScopeRevisionSchema,
    answer: z.string().min(1),
    /** The language the question was asked in, which may differ from the screen. */
    language: z.enum(["en", "hi", "mr"]),
    /** Exact values behind the answer, already formatted. The first one leads. */
    figures: z
      .array(z.object({ label: z.string().min(1), value: z.string().min(1) }).strict())
      .default([]),
    howCalculated: z.string().min(1).optional(),
    /** What these records cannot prove. */
    limitation: z.string().min(1).optional(),
    evidence: z.array(EvidenceRefSchema),
    blockedCategories: z.array(DisclosureCategorySchema).default([]),
    nextAction: z.string().min(1).optional(),
    /** Owner screens only. Always a path inside this app. */
    nextHref: z.string().startsWith("/owner").optional(),
    /** True when no live model understood the question, so word matching chose the answer. */
    isFallback: z.boolean(),
  })
  .strict();
export type AskHorizonResult = z.infer<typeof AskHorizonResultSchema>;

export const AskHorizonResponseSchema = createApiSuccessResponseSchema(
  AskHorizonResultSchema,
);
export type AskHorizonResponse = z.infer<typeof AskHorizonResponseSchema>;

// ---------------------------------------------------------------------------
// /api/push (optional browser notifications)
// ---------------------------------------------------------------------------

/** The server calls this address, so only the browsers' own services are allowed. */
const PushEndpointSchema = z
  .url({ protocol: /^https$/ })
  .max(1000)
  .refine((value) => {
    const { hostname, port } = new URL(value);
    return (
      port === "" &&
      (hostname === "fcm.googleapis.com" ||
        /\.(push\.services\.mozilla\.com|notify\.windows\.com|push\.apple\.com)$/.test(hostname))
    );
  }, "Unknown notification service");

export const PushSubscriptionSchema = z.object({
  endpoint: PushEndpointSchema,
  keys: z.object({
    p256dh: z.string().regex(/^[\w-]{80,100}=*$/),
    auth: z.string().regex(/^[\w-]{16,32}=*$/),
  }),
});

export const SubscribeToPushRequestSchema = z
  .object({ subscription: PushSubscriptionSchema, locale: z.enum(["en", "hi", "mr"]) })
  .strict();

export const UnsubscribeFromPushRequestSchema = z
  .object({ endpoint: PushEndpointSchema })
  .strict();

export const PushKeyResponseSchema = createApiSuccessResponseSchema(
  z.object({ publicKey: z.string().nullable() }).strict(),
);
