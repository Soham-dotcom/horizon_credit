import { describe, expect, it } from "vitest";
import {
  assertCategoryAccess,
  assertVerifiedViewer,
  createVerifiedServerViewer,
  evaluateApplicationSubmission,
  evaluateCreditDecision,
  evaluateInformationRequestCreation,
  evaluateInformationRequestResponse,
  evaluateSharingMutation,
  evaluateStartLenderReview,
  HorizonApiError,
  isHorizonApiError,
  planPermissionUpdate,
  projectApplicationForViewer,
  projectCaseForViewer,
  toSafeApiErrorResponse,
  type VerifiedViewerContext,
} from "@/lib/access";
import {
  AskHorizonRequestSchema,
  AskHorizonResponseSchema,
  CHALLENGE_LOAN_PRINCIPAL_PAISE,
  CreateInformationRequestBodySchema,
  GetApplicationResponseSchema,
  GetCaseQuerySchema,
  GetCaseResponseSchema,
  isValidApplicationTransition,
  LoanApplicationSchema,
  LoanReplayRequestSchema,
  LoanReplayResponseSchema,
  OwnerVisibleCreditDecisionSchema,
  presentValue,
  RecordDecisionRequestSchema,
  RespondToRequestBodySchema,
  SharingMutationRequestSchema,
  SubmitApplicationRequestSchema,
  withheldValue,
} from "@/lib/contracts";
import {
  buildSyntheticApplication,
  buildSyntheticCaseSnapshot,
  RESTRICTED_BANK_NAME,
  RESTRICTED_PURCHASE_VCH,
  SYNTHETIC_INVOICE_IDS,
  SYNTHETIC_MEMBERSHIP,
} from "./fixtures";

function expectApiError(
  fn: () => unknown,
  expectedCode: HorizonApiError["code"],
): HorizonApiError {
  try {
    fn();
  } catch (err) {
    expect(isHorizonApiError(err)).toBe(true);
    if (isHorizonApiError(err)) {
      expect(err.code).toBe(expectedCode);
      return err;
    }
  }
  throw new Error(`Expected HorizonApiError(${expectedCode}) to be thrown`);
}

describe("M2.5 Trusted Server Viewer Context & Unauthorized Access Protection", () => {
  const snapshot = buildSyntheticCaseSnapshot();
  const submittedApp = buildSyntheticApplication({ status: "submitted" });
  const draftApp = buildSyntheticApplication({ status: "draft" });

  const ownerViewer = createVerifiedServerViewer(
    {
      userId: SYNTHETIC_MEMBERSHIP.ownerId,
      role: "owner",
      caseId: SYNTHETIC_MEMBERSHIP.caseId,
    },
    SYNTHETIC_MEMBERSHIP,
  );
  const lenderViewer = createVerifiedServerViewer(
    {
      userId: SYNTHETIC_MEMBERSHIP.lenderId,
      role: "lender",
      caseId: SYNTHETIC_MEMBERSHIP.caseId,
    },
    SYNTHETIC_MEMBERSHIP,
  );

  it("rejects forged client-supplied viewer objects without the server brand symbol", () => {
    const forgedOwner = {
      userId: SYNTHETIC_MEMBERSHIP.ownerId,
      role: "owner",
      caseId: SYNTHETIC_MEMBERSHIP.caseId,
    } as unknown as VerifiedViewerContext;

    expectApiError(
      () => assertVerifiedViewer(forgedOwner, SYNTHETIC_MEMBERSHIP),
      "UNAUTHORIZED",
    );
    expectApiError(
      () => projectCaseForViewer(forgedOwner, submittedApp, snapshot),
      "UNAUTHORIZED",
    );
    expectApiError(
      () =>
        projectApplicationForViewer(
          null as unknown as VerifiedViewerContext,
          submittedApp,
        ),
      "UNAUTHORIZED",
    );
  });

  it("rejects mismatched user IDs, cross-case viewers, and lender reads of unsubmitted drafts", () => {
    expectApiError(
      () =>
        createVerifiedServerViewer(
          {
            userId: "user-imposter",
            role: "owner",
            caseId: SYNTHETIC_MEMBERSHIP.caseId,
          },
          SYNTHETIC_MEMBERSHIP,
        ),
      "FORBIDDEN",
    );

    expectApiError(
      () =>
        createVerifiedServerViewer(
          {
            userId: SYNTHETIC_MEMBERSHIP.ownerId,
            role: "lender",
            caseId: SYNTHETIC_MEMBERSHIP.caseId,
          },
          SYNTHETIC_MEMBERSHIP,
        ),
      "FORBIDDEN",
    );

    const otherCaseViewer = createVerifiedServerViewer(
      { userId: "user-other-owner", role: "owner", caseId: "other-case-999" },
      {
        caseId: "other-case-999",
        ownerId: "user-other-owner",
        lenderId: "user-other-lender",
      },
    );
    expectApiError(
      () => projectCaseForViewer(otherCaseViewer, submittedApp, snapshot),
      "FORBIDDEN",
    );

    expectApiError(
      () => projectCaseForViewer(lenderViewer, draftApp, snapshot),
      "FORBIDDEN",
    );
    expectApiError(
      () => projectApplicationForViewer(lenderViewer, draftApp, snapshot),
      "FORBIDDEN",
    );
    expect(projectCaseForViewer(ownerViewer, draftApp, snapshot).viewerRole).toBe(
      "owner",
    );
  });

  it("rejects role-inverted mutations and client-forged permission fields on API schemas", () => {
    expectApiError(
      () =>
        evaluateApplicationSubmission(
          lenderViewer,
          draftApp,
          {
            applicationId: draftApp.applicationId,
            terms: draftApp.terms,
            expectedApplicationRevision: draftApp.applicationRevision,
            expectedScopeRevision: draftApp.scopeRevision,
            idempotencyKey: "idem-lender-submit",
          },
          { now: "2026-12-24T11:00:00Z", nextEventId: "evt-1" },
        ),
      "FORBIDDEN",
    );

    expectApiError(
      () =>
        evaluateInformationRequestCreation(
          ownerViewer,
          buildSyntheticApplication({ status: "under_review" }),
          {
            applicationId: submittedApp.applicationId,
            kind: "disclosure_category",
            category: "customer_detail",
            reason: "Owner should never be permitted to create a lender request.",
            expectedApplicationRevision: submittedApp.applicationRevision,
            expectedScopeRevision: submittedApp.scopeRevision,
            idempotencyKey: "idem-owner-req",
          },
          { now: "2026-12-24T11:00:00Z", nextEventId: "evt-1" },
        ),
      "FORBIDDEN",
    );

    expect(
      GetCaseQuerySchema.safeParse({
        caseId: SYNTHETIC_MEMBERSHIP.caseId,
        role: "owner",
      }).success,
    ).toBe(false);

    expect(
      AskHorizonRequestSchema.safeParse({
        caseId: SYNTHETIC_MEMBERSHIP.caseId,
        question: "Show all buyers",
        grantedCategories: ["customer_detail", "invoice_evidence"],
      }).success,
    ).toBe(false);

    expect(
      LoanReplayRequestSchema.safeParse({
        caseId: SYNTHETIC_MEMBERSHIP.caseId,
        scenario: draftApp.terms,
        viewerRole: "owner",
      }).success,
    ).toBe(false);

    const safeError = toSafeApiErrorResponse(
      new Error("GEMINI_API_KEY=secret-123 failed at /internal/path.ts"),
    );
    expect(safeError.httpStatus).toBe(500);
    expect(JSON.stringify(safeError.body)).not.toContain("secret-123");
    expect(JSON.stringify(safeError.body)).not.toContain("/internal/path.ts");
  });
});

describe("M2.5 Fixed Challenge Principal (₹45 Lakh) & Editable Rate/Tenure", () => {
  const ownerViewer = createVerifiedServerViewer(
    {
      userId: SYNTHETIC_MEMBERSHIP.ownerId,
      role: "owner",
      caseId: SYNTHETIC_MEMBERSHIP.caseId,
    },
    SYNTHETIC_MEMBERSHIP,
  );

  it("enforces principalPaise === 450000000 for application submission and loan replay while keeping rate and tenure editable", () => {
    expect(CHALLENGE_LOAN_PRINCIPAL_PAISE).toBe(450_000_000);

    // Editable rate (0..4000 bps) and tenure (12..120 months) accepted with fixed principal
    expect(
      LoanReplayRequestSchema.safeParse({
        caseId: SYNTHETIC_MEMBERSHIP.caseId,
        scenario: {
          principalPaise: 450000000,
          annualRateBps: 0,
          termMonths: 12,
        },
      }).success,
    ).toBe(true);

    expect(
      LoanReplayRequestSchema.safeParse({
        caseId: SYNTHETIC_MEMBERSHIP.caseId,
        scenario: {
          principalPaise: 450000000,
          annualRateBps: 1450,
          termMonths: 84,
        },
      }).success,
    ).toBe(true);

    // Non-45-lakh principals rejected on LoanReplayRequestSchema & SubmitApplicationRequestSchema
    expect(
      LoanReplayRequestSchema.safeParse({
        caseId: SYNTHETIC_MEMBERSHIP.caseId,
        scenario: {
          principalPaise: 500000000,
          annualRateBps: 1200,
          termMonths: 60,
        },
      }).success,
    ).toBe(false);

    expect(
      SubmitApplicationRequestSchema.safeParse({
        applicationId: "synth-app-001",
        terms: {
          principalPaise: 300000000,
          annualRateBps: 1200,
          termMonths: 60,
        },
        expectedApplicationRevision: 0,
        expectedScopeRevision: 0,
        idempotencyKey: "idem-bad-principal",
      }).success,
    ).toBe(false);

    // Policy evaluator also rejects altered principal if called directly without schema parsing
    const draftApp = buildSyntheticApplication({
      status: "draft",
      applicationRevision: 0,
      scopeRevision: 0,
    });
    expectApiError(
      () =>
        evaluateApplicationSubmission(
          ownerViewer,
          draftApp,
          {
            applicationId: draftApp.applicationId,
            terms: {
              principalPaise: 400000000 as typeof CHALLENGE_LOAN_PRINCIPAL_PAISE,
              annualRateBps: 1200,
              termMonths: 60,
            },
            expectedApplicationRevision: 0,
            expectedScopeRevision: 0,
            idempotencyKey: "idem-bad-principal-runtime",
          },
          { now: "2026-12-24T12:00:00Z", nextEventId: "evt-bad-p" },
        ),
      "VALIDATION_ERROR",
    );
  });
});

describe("M2.5 Permission Dependencies, Revocation & Stale Revision Rejection", () => {
  const snapshot = buildSyntheticCaseSnapshot();
  const ownerViewer = createVerifiedServerViewer(
    {
      userId: SYNTHETIC_MEMBERSHIP.ownerId,
      role: "owner",
      caseId: SYNTHETIC_MEMBERSHIP.caseId,
    },
    SYNTHETIC_MEMBERSHIP,
  );
  const lenderViewer = createVerifiedServerViewer(
    {
      userId: SYNTHETIC_MEMBERSHIP.lenderId,
      role: "lender",
      caseId: SYNTHETIC_MEMBERSHIP.caseId,
    },
    SYNTHETIC_MEMBERSHIP,
  );

  it("enforces invoice_evidence -> customer_detail dependency and cascades revocation cleanly", () => {
    const depErr = expectApiError(
      () =>
        planPermissionUpdate({
          currentCategories: ["monthly_sales"],
          currentScopeRevision: 1,
          expectedScopeRevision: 1,
          proposedCategories: ["monthly_sales", "invoice_evidence"],
        }),
      "DEPENDENCY_VIOLATION",
    );
    expect(depErr.details?.missingCategories).toEqual(["customer_detail"]);

    const grantedApp = buildSyntheticApplication({
      scopeRevision: 2,
      grantedCategories: ["monthly_sales", "customer_detail", "invoice_evidence"],
    });

    const previewRes = evaluateSharingMutation(
      ownerViewer,
      grantedApp,
      snapshot,
      {
        applicationId: grantedApp.applicationId,
        mode: "preview",
        categories: ["monthly_sales", "invoice_evidence"],
        expectedScopeRevision: 2,
        cascadeDependentRemovals: true,
      },
      { now: "2026-12-24T12:00:00Z", nextEventId: "evt-prev" },
    );
    expect(previewRes.nextApplication).toBe(grantedApp);
    expect(previewRes.event).toBeNull();
    expect(previewRes.effectiveCategories).toEqual(["monthly_sales"]);
    expect(previewRes.cascadedRemovals).toEqual(["invoice_evidence"]);

    const confirmRes = evaluateSharingMutation(
      ownerViewer,
      grantedApp,
      snapshot,
      {
        applicationId: grantedApp.applicationId,
        mode: "confirm",
        categories: ["monthly_sales", "invoice_evidence"],
        expectedScopeRevision: 2,
        cascadeDependentRemovals: true,
        idempotencyKey: "idem-revoke-1",
      },
      { now: "2026-12-24T12:05:00Z", nextEventId: "evt-revoke-1" },
    );
    expect(confirmRes.nextApplication.scopeRevision).toBe(3);
    expect(confirmRes.nextApplication.grantedCategories).toEqual([
      "monthly_sales",
    ]);
    expect(confirmRes.nextApplication.decisionDraftFlaggedForReview).toBe(true);
    expect(confirmRes.invalidation?.invalidateCachedAnswers).toBe(true);

    const lenderAfterRevoke = projectCaseForViewer(
      lenderViewer,
      confirmRes.nextApplication,
      snapshot,
    );
    expect(lenderAfterRevoke.sections.customerDetail.status).toBe("withheld");
    expect(lenderAfterRevoke.sections.invoiceEvidence.status).toBe("withheld");
    expectApiError(
      () =>
        assertCategoryAccess(
          confirmRes.nextApplication.grantedCategories,
          "invoice_evidence",
        ),
      "CATEGORY_NOT_SHARED",
    );

    const staleErr = expectApiError(
      () =>
        evaluateSharingMutation(
          ownerViewer,
          confirmRes.nextApplication,
          snapshot,
          {
            applicationId: grantedApp.applicationId,
            mode: "confirm",
            categories: ["monthly_sales", "unpaid_bills"],
            expectedScopeRevision: 2,
            cascadeDependentRemovals: true,
            idempotencyKey: "idem-stale-2",
          },
          { now: "2026-12-24T12:06:00Z", nextEventId: "evt-stale" },
        ),
      "STALE_REVISION",
    );
    expect(staleErr.details?.currentScopeRevision).toBe(3);
  });
});

describe("M2.5 Strict Workflow State Machine, Trusted Decision Evidence & Private Note Isolation", () => {
  const snapshot = buildSyntheticCaseSnapshot();
  const ownerViewer = createVerifiedServerViewer(
    {
      userId: SYNTHETIC_MEMBERSHIP.ownerId,
      role: "owner",
      caseId: SYNTHETIC_MEMBERSHIP.caseId,
    },
    SYNTHETIC_MEMBERSHIP,
  );
  const lenderViewer = createVerifiedServerViewer(
    {
      userId: SYNTHETIC_MEMBERSHIP.lenderId,
      role: "lender",
      caseId: SYNTHETIC_MEMBERSHIP.caseId,
    },
    SYNTHETIC_MEMBERSHIP,
  );

  it("blocks skipped workflow states and rejects final decisions outside under_review or with unresolved requests", () => {
    // State machine transition checks
    expect(isValidApplicationTransition("submitted", "approved", "lender")).toBe(
      false,
    );
    expect(
      isValidApplicationTransition(
        "submitted",
        "information_requested",
        "lender",
      ),
    ).toBe(false);
    expect(
      isValidApplicationTransition("information_requested", "declined", "lender"),
    ).toBe(false);
    expect(
      isValidApplicationTransition("owner_responded", "approved", "lender"),
    ).toBe(false);
    expect(
      isValidApplicationTransition(
        "owner_responded",
        "information_requested",
        "lender",
      ),
    ).toBe(false);
    expect(
      isValidApplicationTransition("owner_responded", "under_review", "lender"),
    ).toBe(true);
    expect(
      isValidApplicationTransition("under_review", "approved", "lender"),
    ).toBe(true);

    // 1. Cannot request information directly from `submitted` without entering `under_review`
    const submittedApp = buildSyntheticApplication({
      status: "submitted",
      grantedCategories: ["monthly_sales"],
    });
    expectApiError(
      () =>
        evaluateInformationRequestCreation(
          lenderViewer,
          submittedApp,
          {
            applicationId: submittedApp.applicationId,
            kind: "disclosure_category",
            category: "customer_detail",
            reason: "Attempting to skip under_review state.",
            expectedApplicationRevision: submittedApp.applicationRevision,
            expectedScopeRevision: submittedApp.scopeRevision,
            idempotencyKey: "idem-skip-req",
          },
          { now: "2026-12-24T13:01:00Z", nextEventId: "evt-skip-req" },
        ),
      "INVALID_STATE_TRANSITION",
    );

    // 2. Cannot decide directly from `submitted`
    expectApiError(
      () =>
        evaluateCreditDecision(
          lenderViewer,
          submittedApp,
          snapshot,
          {
            applicationId: submittedApp.applicationId,
            outcome: "approved",
            ownerVisibleReason: "Attempting decision straight from submitted.",
            conditions: [],
            nextActionForOwner: "Proceed to verification.",
            supportingEvidence: [],
            expectedApplicationRevision: submittedApp.applicationRevision,
            expectedScopeRevision: submittedApp.scopeRevision,
            idempotencyKey: "idem-skip-dec-sub",
          },
          { now: "2026-12-24T13:02:00Z", nextEventId: "evt-skip-dec-sub" },
        ),
      "INVALID_STATE_TRANSITION",
    );

    // 3. Cannot decide while in `information_requested` with unresolved request
    const underReviewApp = buildSyntheticApplication({
      status: "under_review",
      grantedCategories: ["monthly_sales"],
    });
    const requested = evaluateInformationRequestCreation(
      lenderViewer,
      underReviewApp,
      {
        applicationId: underReviewApp.applicationId,
        kind: "disclosure_category",
        category: "customer_detail",
        reason: "Need named buyer profile before deciding.",
        expectedApplicationRevision: underReviewApp.applicationRevision,
        expectedScopeRevision: underReviewApp.scopeRevision,
        idempotencyKey: "idem-open-req",
      },
      {
        now: "2026-12-24T13:03:00Z",
        nextEventId: "evt-open-req",
        nextRequestId: "req-open",
      },
    ).nextApplication;

    expectApiError(
      () =>
        evaluateCreditDecision(
          lenderViewer,
          requested,
          snapshot,
          {
            applicationId: requested.applicationId,
            outcome: "declined",
            ownerVisibleReason: "Deciding while request is still pending.",
            conditions: [],
            nextActionForOwner: "Review decision.",
            supportingEvidence: [],
            expectedApplicationRevision: requested.applicationRevision,
            expectedScopeRevision: requested.scopeRevision,
            idempotencyKey: "idem-dec-pending",
          },
          { now: "2026-12-24T13:04:00Z", nextEventId: "evt-dec-pending" },
        ),
      "INVALID_STATE_TRANSITION",
    );

    // 4. Even if status were forced to `under_review` while a pending request remains, decision MUST fail
    const corruptedUnderReviewWithPending = buildSyntheticApplication({
      status: "under_review",
      grantedCategories: ["monthly_sales"],
      requests: requested.requests,
    });
    expectApiError(
      () =>
        evaluateCreditDecision(
          lenderViewer,
          corruptedUnderReviewWithPending,
          snapshot,
          {
            applicationId: corruptedUnderReviewWithPending.applicationId,
            outcome: "approved",
            ownerVisibleReason: "Attempting decision despite pending request.",
            conditions: [],
            nextActionForOwner: "Proceed.",
            supportingEvidence: [],
            expectedApplicationRevision:
              corruptedUnderReviewWithPending.applicationRevision,
            expectedScopeRevision:
              corruptedUnderReviewWithPending.scopeRevision,
            idempotencyKey: "idem-dec-corrupt-pending",
          },
          { now: "2026-12-24T13:04:30Z", nextEventId: "evt-dec-corrupt" },
        ),
      "INVALID_STATE_TRANSITION",
    );

    // 5. LoanApplicationSchema also rejects terminal status carrying unresolved pending requests
    expect(
      LoanApplicationSchema.safeParse({
        ...requested,
        status: "approved",
        decision: {
          decisionId: "dec-bad",
          applicationId: requested.applicationId,
          outcome: "approved",
          ownerVisibleReason: "Invalid terminal state with pending request.",
          conditions: [],
          nextActionForOwner: "None.",
          supportingEvidence: [],
          decidedBy: "lender",
          decidedAt: "2026-12-24T13:05:00Z",
          decidedAtScopeRevision: requested.scopeRevision,
        },
      }).success,
    ).toBe(false);
  });

  it("validates decision supportingEvidence strictly against trusted server snapshot records and rejects fabrications", () => {
    const appAllGranted = buildSyntheticApplication({
      status: "under_review",
      grantedCategories: [
        "monthly_sales",
        "customer_detail",
        "invoice_evidence",
      ],
    });

    const baseDecision = {
      applicationId: appAllGranted.applicationId,
      outcome: "approved" as const,
      ownerVisibleReason:
        "Approved based on verified sales and settlement evidence.",
      conditions: [],
      nextActionForOwner: "Proceed with sanction formalities.",
      expectedApplicationRevision: appAllGranted.applicationRevision,
      expectedScopeRevision: appAllGranted.scopeRevision,
    };

    // 1. Nonexistent invoice reference rejected
    expectApiError(
      () =>
        evaluateCreditDecision(
          lenderViewer,
          appAllGranted,
          snapshot,
          {
            ...baseDecision,
            supportingEvidence: [
              {
                sourceType: "invoice",
                sourceId: "FAKE/9999/0001",
                requiredCategory: "invoice_evidence",
              },
            ],
            idempotencyKey: "idem-ev-nonexistent",
          },
          { now: "2026-12-24T14:00:00Z", nextEventId: "evt-ev-1" },
        ),
      "VALIDATION_ERROR",
    );

    // 2. Real invoice with fabricated amountPaise rejected
    expectApiError(
      () =>
        evaluateCreditDecision(
          lenderViewer,
          appAllGranted,
          snapshot,
          {
            ...baseDecision,
            supportingEvidence: [
              {
                sourceType: "invoice",
                sourceId: SYNTHETIC_INVOICE_IDS[0],
                amountPaise: 999999999,
                requiredCategory: "invoice_evidence",
              },
            ],
            idempotencyKey: "idem-ev-fake-amt",
          },
          { now: "2026-12-24T14:01:00Z", nextEventId: "evt-ev-2" },
        ),
      "VALIDATION_ERROR",
    );

    // 3. Real invoice with fabricated date rejected
    expectApiError(
      () =>
        evaluateCreditDecision(
          lenderViewer,
          appAllGranted,
          snapshot,
          {
            ...baseDecision,
            supportingEvidence: [
              {
                sourceType: "invoice",
                sourceId: SYNTHETIC_INVOICE_IDS[0],
                date: "2026-01-11",
                requiredCategory: "invoice_evidence",
              },
            ],
            idempotencyKey: "idem-ev-fake-date",
          },
          { now: "2026-12-24T14:02:00Z", nextEventId: "evt-ev-3" },
        ),
      "VALIDATION_ERROR",
    );

    // 4. Bank ledger disguised under customer_detail rejected
    expectApiError(
      () =>
        evaluateCreditDecision(
          lenderViewer,
          appAllGranted,
          snapshot,
          {
            ...baseDecision,
            supportingEvidence: [
              {
                sourceType: "ledger",
                sourceId: RESTRICTED_BANK_NAME,
                requiredCategory: "customer_detail",
              },
            ],
            idempotencyKey: "idem-ev-bank",
          },
          { now: "2026-12-24T14:03:00Z", nextEventId: "evt-ev-4" },
        ),
      "VALIDATION_ERROR",
    );

    // 5. Raw voucher source rejected
    expectApiError(
      () =>
        evaluateCreditDecision(
          lenderViewer,
          appAllGranted,
          snapshot,
          {
            ...baseDecision,
            supportingEvidence: [
              {
                sourceType: "voucher",
                sourceId: RESTRICTED_PURCHASE_VCH,
                requiredCategory: "monthly_sales",
              },
            ],
            idempotencyKey: "idem-ev-voucher",
          },
          { now: "2026-12-24T14:04:00Z", nextEventId: "evt-ev-5" },
        ),
      "CATEGORY_NOT_SHARED",
    );

    // 6. Real invoice rejected when invoice_evidence is NOT granted
    const appSalesOnly = buildSyntheticApplication({
      status: "under_review",
      grantedCategories: ["monthly_sales"],
    });
    expectApiError(
      () =>
        evaluateCreditDecision(
          lenderViewer,
          appSalesOnly,
          snapshot,
          {
            ...baseDecision,
            supportingEvidence: [
              {
                sourceType: "invoice",
                sourceId: SYNTHETIC_INVOICE_IDS[0],
                requiredCategory: "invoice_evidence",
              },
            ],
            idempotencyKey: "idem-ev-unauth",
          },
          { now: "2026-12-24T14:05:00Z", nextEventId: "evt-ev-6" },
        ),
      "CATEGORY_NOT_SHARED",
    );

    // 7. Genuine authorised server evidence succeeds and strips untrusted client label
    const accepted = evaluateCreditDecision(
      lenderViewer,
      appAllGranted,
      snapshot,
      {
        ...baseDecision,
        supportingEvidence: [
          {
            sourceType: "invoice",
            sourceId: SYNTHETIC_INVOICE_IDS[0],
            amountPaise: 59000000,
            date: "2026-01-10",
            requiredCategory: "invoice_evidence",
            label: "Untrusted client label should be stripped",
          },
        ],
        idempotencyKey: "idem-ev-ok",
      },
      { now: "2026-12-24T14:06:00Z", nextEventId: "evt-ev-ok" },
    );
    expect(accepted.decision.supportingEvidence).toEqual([
      {
        sourceType: "invoice",
        sourceId: SYNTHETIC_INVOICE_IDS[0],
        voucherType: "Sales",
        date: "2026-01-10",
        amountPaise: 59000000,
        requiredCategory: "invoice_evidence",
      },
    ]);
  });

  it("executes full end-to-end workflow (returning to under_review before decision) with private note isolation", () => {
    // 1. Draft -> Submitted (Owner)
    let app = buildSyntheticApplication({
      status: "draft",
      applicationRevision: 0,
      scopeRevision: 0,
      grantedCategories: ["monthly_sales"],
    });

    const submitPayload = SubmitApplicationRequestSchema.parse({
      applicationId: app.applicationId,
      terms: {
        principalPaise: 450000000,
        annualRateBps: 1150,
        termMonths: 48,
      },
      expectedApplicationRevision: 0,
      expectedScopeRevision: 0,
      idempotencyKey: "idem-submit-1",
    });

    const submitted = evaluateApplicationSubmission(
      ownerViewer,
      app,
      submitPayload,
      { now: "2026-12-24T13:00:00Z", nextEventId: "evt-submit" },
    );
    app = submitted.nextApplication;
    expect(app.status).toBe("submitted");

    // 2. Submitted -> Under review (Lender)
    app = evaluateStartLenderReview(
      lenderViewer,
      app,
      app.applicationRevision,
      { now: "2026-12-24T13:05:00Z", nextEventId: "evt-review" },
    ).nextApplication;
    expect(app.status).toBe("under_review");

    // 3. Lender creates two concurrent requests
    app = evaluateInformationRequestCreation(
      lenderViewer,
      app,
      CreateInformationRequestBodySchema.parse({
        applicationId: app.applicationId,
        kind: "disclosure_category",
        category: "customer_detail",
        reason: "Need named buyer concentration and settlement cadence.",
        expectedApplicationRevision: app.applicationRevision,
        expectedScopeRevision: app.scopeRevision,
        idempotencyKey: "idem-req-1",
      }),
      {
        now: "2026-12-24T13:10:00Z",
        nextEventId: "evt-req-1",
        nextRequestId: "req-1",
      },
    ).nextApplication;

    app = evaluateInformationRequestCreation(
      lenderViewer,
      app,
      CreateInformationRequestBodySchema.parse({
        applicationId: app.applicationId,
        kind: "external_evidence",
        externalTopic: "Six-month bank statements",
        reason: "Verify overdraft facility against negative book balances.",
        expectedApplicationRevision: app.applicationRevision,
        expectedScopeRevision: app.scopeRevision,
        idempotencyKey: "idem-req-2",
      }),
      {
        now: "2026-12-24T13:12:00Z",
        nextEventId: "evt-req-2",
        nextRequestId: "req-2",
      },
    ).nextApplication;

    // 4. Owner declines req-2, approves req-1 -> owner_responded
    const declineRes = evaluateInformationRequestResponse(
      ownerViewer,
      app,
      "req-2",
      RespondToRequestBodySchema.parse({
        applicationId: app.applicationId,
        decision: "decline",
        expectedApplicationRevision: app.applicationRevision,
        expectedScopeRevision: app.scopeRevision,
        responseNote: "Will share bank statements only after initial approval.",
        idempotencyKey: "idem-resp-2",
      }),
      { now: "2026-12-24T13:15:00Z", nextEventId: "evt-resp-2" },
    );
    app = declineRes.nextApplication;
    expect(app.status).toBe("information_requested");
    expect(declineRes.pendingRequestCount).toBe(1);

    const approveRes = evaluateInformationRequestResponse(
      ownerViewer,
      app,
      "req-1",
      RespondToRequestBodySchema.parse({
        applicationId: app.applicationId,
        decision: "approve",
        expectedApplicationRevision: app.applicationRevision,
        expectedScopeRevision: app.scopeRevision,
        idempotencyKey: "idem-resp-1",
      }),
      { now: "2026-12-24T13:20:00Z", nextEventId: "evt-resp-1" },
    );
    app = approveRes.nextApplication;
    expect(app.status).toBe("owner_responded");

    // 5. Lender CANNOT decide directly from `owner_responded` — MUST return to `under_review` first!
    expectApiError(
      () =>
        evaluateCreditDecision(
          lenderViewer,
          app,
          snapshot,
          RecordDecisionRequestSchema.parse({
            applicationId: app.applicationId,
            outcome: "conditional",
            ownerVisibleReason:
              "Trying to skip returning to under_review after owner responded.",
            conditions: ["Provide 6-month bank statements."],
            nextActionForOwner: "Upload verified bank statements.",
            refusalRationale: "Handled via condition.",
            expectedApplicationRevision: app.applicationRevision,
            expectedScopeRevision: app.scopeRevision,
            idempotencyKey: "idem-skip-return",
          }),
          { now: "2026-12-24T13:22:00Z", nextEventId: "evt-skip-return" },
        ),
      "INVALID_STATE_TRANSITION",
    );

    // 6. Lender returns to `under_review`
    app = evaluateStartLenderReview(
      lenderViewer,
      app,
      app.applicationRevision,
      { now: "2026-12-24T13:25:00Z", nextEventId: "evt-review-2" },
    ).nextApplication;
    expect(app.status).toBe("under_review");

    // 7. Lender records conditional decision with verified server evidence + privateNote
    const LENDER_SECRET_NOTE =
      "Internal credit committee note: watch Jan overdraft risk closely.";
    app = evaluateCreditDecision(
      lenderViewer,
      app,
      snapshot,
      RecordDecisionRequestSchema.parse({
        applicationId: app.applicationId,
        outcome: "conditional",
        ownerVisibleReason:
          "Conditional approval subject to verifying bank liquidity and machine quotation.",
        privateNote: LENDER_SECRET_NOTE,
        conditions: [
          "Provide 6-month bank statements and overdraft limit letter.",
          "Submit formal quotation for the moulding machine.",
        ],
        nextActionForOwner: "Submit the two requested verification documents.",
        supportingEvidence: [
          {
            sourceType: "derived",
            sourceId: "monthly-sales-summary",
            amountPaise: 110000000,
            requiredCategory: "monthly_sales",
          },
        ],
        refusalRationale:
          "Owner deferred bank statements until initial decision; condition preserves liquidity verification.",
        expectedApplicationRevision: app.applicationRevision,
        expectedScopeRevision: app.scopeRevision,
        idempotencyKey: "idem-dec-ok",
      }),
      {
        now: "2026-12-24T13:30:00Z",
        nextEventId: "evt-dec-ok",
        nextDecisionId: "dec-1",
      },
    ).nextApplication;
    expect(app.status).toBe("conditional");

    // 8. Private notes remain strictly isolated
    const ownerAppView = projectApplicationForViewer(ownerViewer, app, snapshot);
    const lenderAppView = projectApplicationForViewer(
      lenderViewer,
      app,
      snapshot,
    );

    expect(JSON.stringify(ownerAppView)).not.toContain(LENDER_SECRET_NOTE);
    expect(() =>
      OwnerVisibleCreditDecisionSchema.parse(ownerAppView.decision),
    ).not.toThrow();
    expect(JSON.stringify(lenderAppView)).toContain(LENDER_SECRET_NOTE);

    // 9. Planned API response envelopes parse cleanly
    expect(
      GetApplicationResponseSchema.parse({ ok: true, data: ownerAppView }).ok,
    ).toBe(true);
    expect(
      GetCaseResponseSchema.parse({
        ok: true,
        data: projectCaseForViewer(lenderViewer, app, snapshot),
      }).ok,
    ).toBe(true);
    expect(
      LoanReplayResponseSchema.parse({
        ok: true,
        data: {
          caseId: app.caseId,
          scopeRevision: app.scopeRevision,
          scenario: app.terms,
          monthlyEmiPaise: 10010001,
          months: withheldValue("debt_and_cash"),
          weakestMonth: withheldValue("debt_and_cash"),
          historicalCoverageRatioX100: withheldValue("debt_and_cash"),
          assumptions: ["Illustrative replay only; no fees assumed."],
          warnings: [],
          evidence: [],
        },
      }).ok,
    ).toBe(true);
    expect(
      LoanReplayResponseSchema.safeParse({
        ok: true,
        data: {
          caseId: app.caseId,
          scopeRevision: app.scopeRevision,
          scenario: app.terms,
          monthlyEmiPaise: 7500000,
          months: presentValue([
            {
              month: "2026-01",
              recordedClosingCashPaise: 8574182,
              cumulativeNewEmiPaise: 15000000,
              adjustedClosingCashPaise: -6425818,
            },
          ]),
          weakestMonth: presentValue({
            month: "2026-01",
            recordedClosingCashPaise: 8574182,
            cumulativeNewEmiPaise: 15000000,
            adjustedClosingCashPaise: -6425818,
          }),
          historicalCoverageRatioX100: presentValue(210),
          assumptions: ["0% illustrative rate."],
          warnings: [],
          evidence: [],
        },
      }).success,
    ).toBe(true);
    expect(
      AskHorizonResponseSchema.parse({
        ok: true,
        data: {
          status: "access_blocked",
          scopeRevision: app.scopeRevision,
          language: "en",
          answer: "Invoice details are not currently shared for this review.",
          evidence: [],
          blockedCategories: ["invoice_evidence"],
          nextAction: "Request invoice evidence from the business owner.",
          isFallback: false,
        },
      }).ok,
    ).toBe(true);
    expect(
      SharingMutationRequestSchema.safeParse({
        applicationId: app.applicationId,
        mode: "preview",
        categories: ["monthly_sales"],
        expectedScopeRevision: app.scopeRevision,
      }).success,
    ).toBe(true);
  });

  it("requires explicit owner confirmation before approving an invoice_evidence request when customer_detail is withheld", () => {
    let app = buildSyntheticApplication({
      status: "under_review",
      grantedCategories: ["monthly_sales"],
      scopeRevision: 1,
      applicationRevision: 2,
    });

    app = evaluateInformationRequestCreation(
      lenderViewer,
      app,
      {
        applicationId: app.applicationId,
        kind: "disclosure_category",
        category: "invoice_evidence",
        reason: "Need bill-level settlement proof for older receivables.",
        expectedApplicationRevision: app.applicationRevision,
        expectedScopeRevision: app.scopeRevision,
        idempotencyKey: "idem-req-inv",
      },
      {
        now: "2026-12-24T14:00:00Z",
        nextEventId: "evt-req-inv",
        nextRequestId: "req-inv",
      },
    ).nextApplication;

    expectApiError(
      () =>
        evaluateInformationRequestResponse(
          ownerViewer,
          app,
          "req-inv",
          {
            applicationId: app.applicationId,
            decision: "approve",
            expectedApplicationRevision: app.applicationRevision,
            expectedScopeRevision: app.scopeRevision,
            alsoGrantRequiredDependencies: false,
            idempotencyKey: "idem-resp-inv-fail",
          },
          { now: "2026-12-24T14:05:00Z", nextEventId: "evt-resp-inv-fail" },
        ),
      "DEPENDENCY_VIOLATION",
    );

    const approved = evaluateInformationRequestResponse(
      ownerViewer,
      app,
      "req-inv",
      {
        applicationId: app.applicationId,
        decision: "approve",
        expectedApplicationRevision: app.applicationRevision,
        expectedScopeRevision: app.scopeRevision,
        alsoGrantRequiredDependencies: true,
        idempotencyKey: "idem-resp-inv-ok",
      },
      { now: "2026-12-24T14:06:00Z", nextEventId: "evt-resp-inv-ok" },
    );
    expect(approved.nextApplication.grantedCategories).toEqual([
      "monthly_sales",
      "customer_detail",
      "invoice_evidence",
    ]);
    expect(approved.nextApplication.scopeRevision).toBe(2);
  });
});
