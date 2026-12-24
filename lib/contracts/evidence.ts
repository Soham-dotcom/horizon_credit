import { z } from "zod";
import {
  createDisclosableValueSchema,
  DisclosureCategorySchema,
  IdentifierSchema,
  IsoDateSchema,
  MonthKeySchema,
  SignedPaiseSchema,
} from "./primitives";

export const EVIDENCE_SOURCE_TYPES = [
  "voucher",
  "invoice",
  "receipt",
  "ledger",
  "stock_item",
  "derived",
] as const;

export const EvidenceSourceTypeSchema = z.enum(EVIDENCE_SOURCE_TYPES);
export type EvidenceSourceType = z.infer<typeof EvidenceSourceTypeSchema>;

export const VOUCHER_TYPES = [
  "Sales",
  "Purchase",
  "Receipt",
  "Payment",
  "Journal",
  "Contra",
  "Other",
] as const;

export const VoucherTypeSchema = z.enum(VOUCHER_TYPES);
export type VoucherType = z.infer<typeof VoucherTypeSchema>;

export const EvidenceRefSchema = z.object({
  sourceType: EvidenceSourceTypeSchema,
  sourceId: IdentifierSchema,
  voucherType: VoucherTypeSchema.optional(),
  date: IsoDateSchema.optional(),
  amountPaise: SignedPaiseSchema.optional(),
  requiredCategory: DisclosureCategorySchema.optional(),
  label: z.string().min(1).optional(),
});
export type EvidenceRef = z.infer<typeof EvidenceRefSchema>;

export const WARNING_SEVERITIES = ["info", "warning", "error"] as const;
export const WarningSeveritySchema = z.enum(WARNING_SEVERITIES);
export type WarningSeverity = z.infer<typeof WarningSeveritySchema>;

export const WARNING_CODES = [
  "ONE_PAISA_ROUNDING",
  "VOUCHER_IMBALANCE",
  "UNMATCHED_RECEIPT",
  "OVERPAYMENT",
  "DUPLICATE_REFERENCE",
  "MISSING_DATE",
  "INVALID_AMOUNT",
  "MISSING_PAYMENT_TERMS",
  "IDENTITY_MISMATCH",
  "INCOMPLETE_OPENING_STATEMENT",
  "OTHER",
] as const;

export const WarningCodeSchema = z.enum(WARNING_CODES);
export type WarningCode = z.infer<typeof WarningCodeSchema>;

export const ValidationWarningSchema = z.object({
  code: WarningCodeSchema,
  severity: WarningSeveritySchema,
  affectedMetric: z.string().min(1),
  message: z.string().min(1),
  remedy: z.string().min(1).optional(),
  deltaPaise: SignedPaiseSchema.optional(),
  requiredCategory: DisclosureCategorySchema.optional(),
  containsRestrictedIdentifiers: z.boolean().default(false),
  sourceRefs: z.array(EvidenceRefSchema).default([]),
});
export type ValidationWarning = z.infer<typeof ValidationWarningSchema>;

export const METRIC_UNITS = [
  "paise",
  "basis_points",
  "days",
  "count",
] as const;
export const MetricUnitSchema = z.enum(METRIC_UNITS);
export type MetricUnit = z.infer<typeof MetricUnitSchema>;

export const MetricPeriodSchema = z
  .discriminatedUnion("kind", [
    z.object({
      kind: z.literal("as_of"),
      date: IsoDateSchema,
    }),
    z.object({
      kind: z.literal("month"),
      month: MonthKeySchema,
    }),
    z.object({
      kind: z.literal("range"),
      startDate: IsoDateSchema,
      endDate: IsoDateSchema,
    }),
  ])
  .superRefine((period, ctx) => {
    if (period.kind === "range" && period.startDate > period.endDate) {
      ctx.addIssue({
        code: "custom",
        path: ["endDate"],
        message: "Metric range endDate cannot precede startDate",
      });
    }
  });
export type MetricPeriod = z.infer<typeof MetricPeriodSchema>;

export function createMetricEnvelopeSchema<TSchema extends z.ZodTypeAny>(
  valueSchema: TSchema,
) {
  return z.object({
    metricId: IdentifierSchema,
    unit: MetricUnitSchema,
    period: MetricPeriodSchema,
    value: createDisclosableValueSchema(valueSchema),
    method: z.string().min(1),
    assumptions: z.array(z.string().min(1)).default([]),
    warnings: z.array(ValidationWarningSchema).default([]),
    evidence: z.array(EvidenceRefSchema).default([]),
  });
}

export const IntegerMetricEnvelopeSchema =
  createMetricEnvelopeSchema(SignedPaiseSchema);
export type IntegerMetricEnvelope = z.infer<typeof IntegerMetricEnvelopeSchema>;
