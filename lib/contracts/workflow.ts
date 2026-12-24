import { z } from "zod";
import { EvidenceRefSchema } from "./evidence";
import {
  type DisclosureCategory,
  DisclosureCategorySchema,
  IdentifierSchema,
  LoanRateBasisPointsSchema,
  LoanTermMonthsSchema,
  SnapshotVersionSchema,
} from "./primitives";

/**
 * Fixed machine-loan principal for the Horizon challenge case (₹45,00,000 = 450,000,000 paise)
 * per PROJECT-PLAN.md §4 and §8. Rate and tenure remain editable.
 */
export const CHALLENGE_LOAN_PRINCIPAL_PAISE = 450_000_000 as const;

export const ChallengeLoanTermsSchema = z
  .object({
    principalPaise: z.literal(CHALLENGE_LOAN_PRINCIPAL_PAISE, {
      error: `Requested loan principal is fixed at ${CHALLENGE_LOAN_PRINCIPAL_PAISE} paise (₹45,00,000) for this case`,
    }),
    annualRateBps: LoanRateBasisPointsSchema,
    termMonths: LoanTermMonthsSchema,
  })
  .strict();
export type ChallengeLoanTerms = z.infer<typeof ChallengeLoanTermsSchema>;

export const ACTOR_ROLES = ["owner", "lender"] as const;
export const ActorRoleSchema = z.enum(ACTOR_ROLES);
export type ActorRole = z.infer<typeof ActorRoleSchema>;

export const TIMELINE_ACTOR_ROLES = ["owner", "lender", "system"] as const;
export const TimelineActorRoleSchema = z.enum(TIMELINE_ACTOR_ROLES);
export type TimelineActorRole = z.infer<typeof TimelineActorRoleSchema>;

export const ScopeRevisionSchema = z
  .number()
  .int({ message: "Scope revision must be a non-negative integer" })
  .min(0);
export type ScopeRevision = z.infer<typeof ScopeRevisionSchema>;

export const ApplicationRevisionSchema = z
  .number()
  .int({ message: "Application revision must be a non-negative integer" })
  .min(0);
export type ApplicationRevision = z.infer<typeof ApplicationRevisionSchema>;

const ISO_TIMESTAMP_REGEX =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;

function isValidIsoTimestamp(value: string): boolean {
  const match = ISO_TIMESTAMP_REGEX.exec(value);
  if (!match) {
    return false;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6]);

  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    hour > 23 ||
    minute > 59 ||
    second > 59
  ) {
    return false;
  }

  const utc = new Date(Date.UTC(year, month - 1, day));
  if (
    utc.getUTCFullYear() !== year ||
    utc.getUTCMonth() !== month - 1 ||
    utc.getUTCDate() !== day
  ) {
    return false;
  }

  return !Number.isNaN(Date.parse(value));
}

export const IsoTimestampSchema = z
  .string()
  .regex(ISO_TIMESTAMP_REGEX, {
    message: "Timestamp must be an ISO-8601 datetime with timezone offset or Z",
  })
  .refine(isValidIsoTimestamp, {
    message: "Timestamp must represent a valid calendar date and time",
  });
export type IsoTimestamp = z.infer<typeof IsoTimestampSchema>;

export const APPLICATION_STATUSES = [
  "draft",
  "submitted",
  "under_review",
  "information_requested",
  "owner_responded",
  "approved",
  "conditional",
  "declined",
] as const;

export const ApplicationStatusSchema = z.enum(APPLICATION_STATUSES);
export type ApplicationStatus = z.infer<typeof ApplicationStatusSchema>;

export const DECISION_OUTCOMES = [
  "approved",
  "conditional",
  "declined",
] as const;
export const DecisionOutcomeSchema = z.enum(DECISION_OUTCOMES);
export type DecisionOutcome = z.infer<typeof DecisionOutcomeSchema>;

export function isTerminalApplicationStatus(
  status: ApplicationStatus,
): status is DecisionOutcome {
  return (
    status === "approved" || status === "conditional" || status === "declined"
  );
}

/**
 * Valid workflow transitions per PROJECT-PLAN.md §6 and WORK-SPLIT.md §4:
 * Draft -> Submitted -> Under review -> Information requested -> Owner responded -> Under review -> Approved/Conditional/Declined.
 * Direct final decisions are allowed ONLY from `under_review` (with no unresolved requests).
 * Declining an information request never declines the loan application.
 */
export const APPLICATION_TRANSITIONS: Readonly<
  Record<
    ApplicationStatus,
    readonly { readonly to: ApplicationStatus; readonly actor: ActorRole }[]
  >
> = {
  draft: [{ to: "submitted", actor: "owner" }],
  submitted: [{ to: "under_review", actor: "lender" }],
  under_review: [
    { to: "information_requested", actor: "lender" },
    { to: "approved", actor: "lender" },
    { to: "conditional", actor: "lender" },
    { to: "declined", actor: "lender" },
  ],
  information_requested: [{ to: "owner_responded", actor: "owner" }],
  owner_responded: [{ to: "under_review", actor: "lender" }],
  approved: [],
  conditional: [],
  declined: [],
};

export function isValidApplicationTransition(
  from: ApplicationStatus,
  to: ApplicationStatus,
  actor: ActorRole,
): boolean {
  return APPLICATION_TRANSITIONS[from].some(
    (rule) => rule.to === to && rule.actor === actor,
  );
}

export const INFORMATION_REQUEST_KINDS = [
  "disclosure_category",
  "external_evidence",
] as const;
export const InformationRequestKindSchema = z.enum(INFORMATION_REQUEST_KINDS);
export type InformationRequestKind = z.infer<
  typeof InformationRequestKindSchema
>;

export const INFORMATION_REQUEST_STATUSES = [
  "pending",
  "approved",
  "declined",
] as const;
export const InformationRequestStatusSchema = z.enum(
  INFORMATION_REQUEST_STATUSES,
);
export type InformationRequestStatus = z.infer<
  typeof InformationRequestStatusSchema
>;

export const InformationRequestSchema = z
  .object({
    requestId: IdentifierSchema,
    applicationId: IdentifierSchema,
    kind: InformationRequestKindSchema,
    category: DisclosureCategorySchema.optional(),
    externalTopic: z.string().trim().min(1).max(200).optional(),
    reason: z.string().trim().min(10).max(1000),
    status: InformationRequestStatusSchema,
    requestedBy: z.literal("lender"),
    requestedAt: IsoTimestampSchema,
    requestedAtScopeRevision: ScopeRevisionSchema,
    respondedBy: z.literal("owner").optional(),
    respondedAt: IsoTimestampSchema.optional(),
    responseNote: z.string().trim().min(1).max(1000).optional(),
    resolvedScopeRevision: ScopeRevisionSchema.optional(),
  })
  .superRefine((req, ctx) => {
    if (req.kind === "disclosure_category") {
      if (req.category === undefined) {
        ctx.addIssue({
          code: "custom",
          path: ["category"],
          message:
            "Disclosure category request must specify a named disclosure category",
        });
      }
      if (req.externalTopic !== undefined) {
        ctx.addIssue({
          code: "custom",
          path: ["externalTopic"],
          message:
            "Disclosure category request must not also set externalTopic",
        });
      }
    } else {
      if (req.externalTopic === undefined) {
        ctx.addIssue({
          code: "custom",
          path: ["externalTopic"],
          message: "External evidence request must specify externalTopic",
        });
      }
      if (req.category !== undefined) {
        ctx.addIssue({
          code: "custom",
          path: ["category"],
          message: "External evidence request must not set disclosure category",
        });
      }
    }

    if (req.status === "pending") {
      if (
        req.respondedBy !== undefined ||
        req.respondedAt !== undefined ||
        req.resolvedScopeRevision !== undefined
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["status"],
          message:
            "Pending information request cannot include owner response metadata",
        });
      }
    } else {
      if (req.respondedBy !== "owner" || req.respondedAt === undefined) {
        ctx.addIssue({
          code: "custom",
          path: ["respondedAt"],
          message:
            "Resolved information request must record respondedBy: 'owner' and respondedAt",
        });
      }
      if (
        req.respondedAt !== undefined &&
        Date.parse(req.respondedAt) < Date.parse(req.requestedAt)
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["respondedAt"],
          message: "respondedAt cannot precede requestedAt",
        });
      }
    }
  });
export type InformationRequest = z.infer<typeof InformationRequestSchema>;

const CreditDecisionBaseFields = {
  decisionId: IdentifierSchema,
  applicationId: IdentifierSchema,
  outcome: DecisionOutcomeSchema,
  ownerVisibleReason: z.string().trim().min(10).max(2000),
  conditions: z.array(z.string().trim().min(1).max(500)).default([]),
  nextActionForOwner: z.string().trim().min(1).max(500),
  supportingEvidence: z.array(EvidenceRefSchema).default([]),
  decidedBy: z.literal("lender"),
  decidedAt: IsoTimestampSchema,
  decidedAtScopeRevision: ScopeRevisionSchema,
  madeAfterDisclosureRefusal: z.boolean().default(false),
};

function refineDecisionConditions(
  decision: {
    readonly outcome: DecisionOutcome;
    readonly conditions: readonly string[];
  },
  ctx: z.RefinementCtx,
): void {
  if (decision.outcome === "conditional" && decision.conditions.length === 0) {
    ctx.addIssue({
      code: "custom",
      path: ["conditions"],
      message: "Conditional credit decision must list at least one condition",
    });
  }
  if (decision.outcome === "declined" && decision.conditions.length > 0) {
    ctx.addIssue({
      code: "custom",
      path: ["conditions"],
      message: "Declined credit decision must not attach approval conditions",
    });
  }
}

function refineCreditDecision(
  decision: {
    readonly outcome: DecisionOutcome;
    readonly conditions: readonly string[];
    readonly madeAfterDisclosureRefusal: boolean;
    readonly refusalRationale?: string | undefined;
  },
  ctx: z.RefinementCtx,
): void {
  refineDecisionConditions(decision, ctx);
  if (
    decision.madeAfterDisclosureRefusal &&
    decision.refusalRationale === undefined
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["refusalRationale"],
      message:
        "Decision made after a disclosure refusal requires an explicit human refusalRationale",
    });
  }
}

/**
 * Complete server-side credit decision record including lender-only privateNote.
 */
export const CreditDecisionSchema = z
  .object({
    ...CreditDecisionBaseFields,
    refusalRationale: z.string().trim().min(10).max(1000).optional(),
    privateNote: z.string().trim().min(1).max(2000).optional(),
    draftInvalidated: z.boolean().default(false),
  })
  .superRefine(refineCreditDecision);
export type CreditDecision = z.infer<typeof CreditDecisionSchema>;

/**
 * Owner-visible projection of a credit decision.
 * Explicitly excludes lender privateNote, refusalRationale and internal draft
 * flags. The owner still sees madeAfterDisclosureRefusal and the owner reason.
 */
export const OwnerVisibleCreditDecisionSchema = z
  .object(CreditDecisionBaseFields)
  .strict()
  .superRefine(refineDecisionConditions);
export type OwnerVisibleCreditDecision = z.infer<
  typeof OwnerVisibleCreditDecisionSchema
>;

export const TIMELINE_EVENT_TYPES = [
  "application_created",
  "terms_updated",
  "application_submitted",
  "review_started",
  "sharing_updated",
  "sharing_revoked",
  "information_requested",
  "request_approved",
  "request_declined",
  "decision_recorded",
] as const;
export const TimelineEventTypeSchema = z.enum(TIMELINE_EVENT_TYPES);
export type TimelineEventType = z.infer<typeof TimelineEventTypeSchema>;

const TimelineEventBaseFields = {
  eventId: IdentifierSchema,
  idempotencyKey: IdentifierSchema.optional(),
  applicationId: IdentifierSchema,
  eventType: TimelineEventTypeSchema,
  actorRole: TimelineActorRoleSchema,
  occurredAt: IsoTimestampSchema,
  fromStatus: ApplicationStatusSchema.nullable(),
  toStatus: ApplicationStatusSchema,
  scopeRevision: ScopeRevisionSchema,
  visibleReason: z.string().trim().min(1).max(2000).optional(),
  relatedRequestId: IdentifierSchema.optional(),
  affectedCategories: z.array(DisclosureCategorySchema).default([]),
};

export const TimelineEventSchema = z
  .object({
    ...TimelineEventBaseFields,
    privateNote: z.string().trim().min(1).max(2000).optional(),
    privateNoteAuthorRole: ActorRoleSchema.optional(),
  })
  .superRefine((event, ctx) => {
    if (
      event.privateNote !== undefined &&
      event.privateNoteAuthorRole === undefined
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["privateNoteAuthorRole"],
        message:
          "Timeline event carrying privateNote must specify privateNoteAuthorRole",
      });
    }
    if (
      event.privateNote === undefined &&
      event.privateNoteAuthorRole !== undefined
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["privateNoteAuthorRole"],
        message:
          "privateNoteAuthorRole must be omitted when privateNote is absent",
      });
    }
  });
export type TimelineEvent = z.infer<typeof TimelineEventSchema>;

export const VisibleTimelineEventSchema = z
  .object({
    ...TimelineEventBaseFields,
    ownPrivateNote: z.string().trim().min(1).max(2000).optional(),
  })
  .strict();
export type VisibleTimelineEvent = z.infer<typeof VisibleTimelineEventSchema>;

export const LoanApplicationSchema = z
  .object({
    applicationId: IdentifierSchema,
    caseId: IdentifierSchema,
    ownerId: IdentifierSchema,
    lenderId: IdentifierSchema,
    purpose: z.string().trim().min(1).max(300),
    terms: ChallengeLoanTermsSchema,
    status: ApplicationStatusSchema,
    snapshotVersion: SnapshotVersionSchema,
    applicationRevision: ApplicationRevisionSchema,
    scopeRevision: ScopeRevisionSchema,
    grantedCategories: z.array(DisclosureCategorySchema).default([]),
    requests: z.array(InformationRequestSchema).default([]),
    decision: CreditDecisionSchema.nullable().default(null),
    decisionDraftFlaggedForReview: z.boolean().default(false),
    timeline: z.array(TimelineEventSchema).default([]),
    createdAt: IsoTimestampSchema,
    updatedAt: IsoTimestampSchema,
  })
  .superRefine((app, ctx) => {
    const uniqueGrants = new Set<DisclosureCategory>(app.grantedCategories);
    if (uniqueGrants.size !== app.grantedCategories.length) {
      ctx.addIssue({
        code: "custom",
        path: ["grantedCategories"],
        message: "grantedCategories must not contain duplicates",
      });
    }
    if (
      uniqueGrants.has("invoice_evidence") &&
      !uniqueGrants.has("customer_detail")
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["grantedCategories"],
        message:
          "invoice_evidence requires customer_detail to be granted simultaneously",
      });
    }

    if (isTerminalApplicationStatus(app.status)) {
      if (app.decision === null) {
        ctx.addIssue({
          code: "custom",
          path: ["decision"],
          message: `Terminal application status '${app.status}' requires a recorded credit decision`,
        });
      } else if (app.decision.outcome !== app.status) {
        ctx.addIssue({
          code: "custom",
          path: ["decision", "outcome"],
          message: `Decision outcome (${app.decision.outcome}) must match application status (${app.status})`,
        });
      }
      if (app.requests.some((req) => req.status === "pending")) {
        ctx.addIssue({
          code: "custom",
          path: ["requests"],
          message: `Terminal application status '${app.status}' cannot have unresolved pending requests`,
        });
      }
    } else if (app.decision !== null) {
      ctx.addIssue({
        code: "custom",
        path: ["decision"],
        message: `Non-terminal application status '${app.status}' cannot have a finalized credit decision`,
      });
    }

    const pendingCategories = new Set<DisclosureCategory>();
    const pendingTopics = new Set<string>();
    app.requests.forEach((req, idx) => {
      if (req.applicationId !== app.applicationId) {
        ctx.addIssue({
          code: "custom",
          path: ["requests", idx, "applicationId"],
          message: "Request applicationId must match parent applicationId",
        });
      }
      if (req.status === "pending") {
        if (req.kind === "disclosure_category" && req.category) {
          if (pendingCategories.has(req.category)) {
            ctx.addIssue({
              code: "custom",
              path: ["requests", idx, "category"],
              message: `Duplicate pending request for disclosure category '${req.category}'`,
            });
          }
          pendingCategories.add(req.category);
        } else if (req.kind === "external_evidence" && req.externalTopic) {
          const normalized = req.externalTopic.toLowerCase();
          if (pendingTopics.has(normalized)) {
            ctx.addIssue({
              code: "custom",
              path: ["requests", idx, "externalTopic"],
              message: `Duplicate pending request for external evidence topic '${req.externalTopic}'`,
            });
          }
          pendingTopics.add(normalized);
        }
      }
    });

    if (Date.parse(app.updatedAt) < Date.parse(app.createdAt)) {
      ctx.addIssue({
        code: "custom",
        path: ["updatedAt"],
        message: "updatedAt cannot precede createdAt",
      });
    }
  });
export type LoanApplication = z.infer<typeof LoanApplicationSchema>;
