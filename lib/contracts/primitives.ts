import { z } from "zod";

export const SNAPSHOT_SCHEMA_VERSION = "1.0.0" as const;

export const SnapshotVersionSchema = z.literal(SNAPSHOT_SCHEMA_VERSION);
export type SnapshotVersion = z.infer<typeof SnapshotVersionSchema>;

/**
 * Signed integer paise (₹1 = 100 paise).
 * Rejects floating-point numbers, NaN, Infinity, and unsafe integers.
 */
export const SignedPaiseSchema = z
  .number()
  .int({ message: "Monetary values must be integer paise" })
  .refine(Number.isSafeInteger, {
    message: "Monetary values must be within IEEE-754 safe integer bounds",
  });
export type SignedPaise = z.infer<typeof SignedPaiseSchema>;

export const NonNegativePaiseSchema = SignedPaiseSchema.refine(
  (val) => val >= 0,
  { message: "Amount in paise cannot be negative" },
);
export type NonNegativePaise = z.infer<typeof NonNegativePaiseSchema>;

export const PositivePaiseSchema = SignedPaiseSchema.refine((val) => val > 0, {
  message: "Amount in paise must be greater than zero",
});
export type PositivePaise = z.infer<typeof PositivePaiseSchema>;

/**
 * Basis points (1% = 100 bps, 12% = 1,200 bps).
 */
export const BasisPointsSchema = z
  .number()
  .int({ message: "Rates must be integer basis points" })
  .refine((val) => Number.isSafeInteger(val) && val >= 0, {
    message: "Basis points must be a non-negative safe integer",
  });
export type BasisPoints = z.infer<typeof BasisPointsSchema>;

export const SignedBasisPointsSchema = z
  .number()
  .int({ message: "Basis point deltas must be integers" })
  .refine(Number.isSafeInteger, {
    message: "Basis point deltas must be safe integers",
  });
export type SignedBasisPoints = z.infer<typeof SignedBasisPointsSchema>;

export const LoanRateBasisPointsSchema = BasisPointsSchema.refine(
  (val) => val <= 4000,
  { message: "Demo loan annual rate must be between 0 and 4,000 bps (0–40%)" },
);
export type LoanRateBasisPoints = z.infer<typeof LoanRateBasisPointsSchema>;

export const LoanTermMonthsSchema = z
  .number()
  .int({ message: "Loan term must be an integer number of months" })
  .min(12, { message: "Loan term must be at least 12 months" })
  .max(120, { message: "Loan term must be at most 120 months" });
export type LoanTermMonths = z.infer<typeof LoanTermMonthsSchema>;

const ISO_DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

function isValidCalendarDate(value: string): boolean {
  const match = ISO_DATE_REGEX.exec(value);
  if (!match) {
    return false;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const utc = new Date(Date.UTC(year, month - 1, day));
  return (
    utc.getUTCFullYear() === year &&
    utc.getUTCMonth() === month - 1 &&
    utc.getUTCDate() === day
  );
}

/**
 * Calendar date in strict ISO YYYY-MM-DD format.
 */
export const IsoDateSchema = z
  .string()
  .regex(ISO_DATE_REGEX, { message: "Date must be in YYYY-MM-DD format" })
  .refine(isValidCalendarDate, {
    message: "Date must be a valid calendar date",
  });
export type IsoDate = z.infer<typeof IsoDateSchema>;

const MONTH_KEY_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

/**
 * Monthly period key in strict YYYY-MM format.
 */
export const MonthKeySchema = z.string().regex(MONTH_KEY_REGEX, {
  message: "Month key must be in YYYY-MM format (01–12)",
});
export type MonthKey = z.infer<typeof MonthKeySchema>;

const MS_PER_UTC_DAY = 86_400_000;

function parseValidatedIsoUtcMs(isoDate: string): number {
  const [yearStr, monthStr, dayStr] = isoDate.split("-");
  return Date.UTC(Number(yearStr), Number(monthStr) - 1, Number(dayStr));
}

/**
 * Computes exact UTC calendar day difference (`endIsoDate - startIsoDate`)
 * for two `YYYY-MM-DD` dates without local timezone or DST drift.
 */
export function diffCalendarDays(
  startIsoDate: string,
  endIsoDate: string,
): number {
  const startMs = parseValidatedIsoUtcMs(startIsoDate);
  const endMs = parseValidatedIsoUtcMs(endIsoDate);
  return Math.round((endMs - startMs) / MS_PER_UTC_DAY);
}

export function isoDateToMonthKey(isoDate: string): string {
  return isoDate.slice(0, 7);
}

export function nextMonthKey(monthKey: string): string {
  const [yearStr, monthStr] = monthKey.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  if (month === 12) {
    return `${String(year + 1).padStart(4, "0")}-01`;
  }
  return `${String(year).padStart(4, "0")}-${String(month + 1).padStart(2, "0")}`;
}

export const RECORD_RELIABILITY_STATES = ["verified", "unreliable"] as const;
export const RecordReliabilitySchema = z.enum(RECORD_RELIABILITY_STATES);
export type RecordReliability = z.infer<typeof RecordReliabilitySchema>;

export const ReportingPeriodSchema = z
  .object({
    startDate: IsoDateSchema,
    endDate: IsoDateSchema,
    cutoffDate: IsoDateSchema,
    lastTransactionDate: IsoDateSchema.optional(),
  })
  .superRefine((period, ctx) => {
    if (period.startDate > period.endDate) {
      ctx.addIssue({
        code: "custom",
        path: ["endDate"],
        message: "Reporting endDate cannot precede startDate",
      });
    }
    if (
      period.cutoffDate < period.startDate ||
      period.cutoffDate > period.endDate
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["cutoffDate"],
        message: "cutoffDate must lie within [startDate, endDate]",
      });
    }
    if (
      period.lastTransactionDate !== undefined &&
      (period.lastTransactionDate < period.startDate ||
        period.lastTransactionDate > period.cutoffDate)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["lastTransactionDate"],
        message:
          "lastTransactionDate must lie within [startDate, cutoffDate]",
      });
    }
  });
export type ReportingPeriod = z.infer<typeof ReportingPeriodSchema>;

/**
 * Preserves exact source identifiers (including slashes like SGP/2512/0001).
 * Rejects empty strings and leading/trailing whitespace.
 */
export const IdentifierSchema = z
  .string()
  .min(1, { message: "Identifier cannot be empty" })
  .refine((val) => val.trim() === val, {
    message: "Identifier must not have leading or trailing whitespace",
  });
export type Identifier = z.infer<typeof IdentifierSchema>;

export const Sha256HexSchema = z
  .string()
  .regex(/^[a-fA-F0-9]{64}$/, { message: "Expected 64-character SHA-256 hex" });
export type Sha256Hex = z.infer<typeof Sha256HexSchema>;

export const DISCLOSURE_CATEGORIES = [
  "monthly_sales",
  "buyer_concentration",
  "unpaid_bills",
  "customer_detail",
  "debt_and_cash",
  "invoice_evidence",
] as const;

export const DisclosureCategorySchema = z.enum(DISCLOSURE_CATEGORIES);
export type DisclosureCategory = z.infer<typeof DisclosureCategorySchema>;

/**
 * Explicit distinction between an actual value (including zero),
 * missing source information ("Unavailable from this file"),
 * withheld information ("Not shared"), and invalid/suppressed data.
 */
export type DisclosableValue<T> =
  | { readonly status: "present"; readonly value: T }
  | { readonly status: "missing"; readonly reason?: string | undefined }
  | {
      readonly status: "withheld";
      readonly requiredCategory?: DisclosureCategory | undefined;
      readonly reason?: string | undefined;
    }
  | {
      readonly status: "invalid";
      readonly issueCode: string;
      readonly message: string;
    };

export function createDisclosableValueSchema<TSchema extends z.ZodTypeAny>(
  valueSchema: TSchema,
) {
  return z.discriminatedUnion("status", [
    z.object({
      status: z.literal("present"),
      value: valueSchema,
    }),
    z.object({
      status: z.literal("missing"),
      reason: z.string().min(1).optional(),
    }),
    z.object({
      status: z.literal("withheld"),
      requiredCategory: DisclosureCategorySchema.optional(),
      reason: z.string().min(1).optional(),
    }),
    z.object({
      status: z.literal("invalid"),
      issueCode: z.string().min(1),
      message: z.string().min(1),
    }),
  ]);
}

export const DisclosableSignedPaiseSchema =
  createDisclosableValueSchema(SignedPaiseSchema);
export type DisclosableSignedPaise = z.infer<
  typeof DisclosableSignedPaiseSchema
>;

export const DisclosableNonNegativePaiseSchema = createDisclosableValueSchema(
  NonNegativePaiseSchema,
);
export type DisclosableNonNegativePaise = z.infer<
  typeof DisclosableNonNegativePaiseSchema
>;

export function presentValue<T>(value: T): DisclosableValue<T> {
  return { status: "present", value };
}

export function missingValue<T = never>(reason?: string): DisclosableValue<T> {
  return reason !== undefined
    ? { status: "missing", reason }
    : { status: "missing" };
}

export function withheldValue<T = never>(
  requiredCategory?: DisclosureCategory,
  reason?: string,
): DisclosableValue<T> {
  return {
    status: "withheld",
    ...(requiredCategory !== undefined ? { requiredCategory } : {}),
    ...(reason !== undefined ? { reason } : {}),
  };
}

export function invalidValue<T = never>(
  issueCode: string,
  message: string,
): DisclosableValue<T> {
  return { status: "invalid", issueCode, message };
}

export function isPresentValue<T>(
  field: DisclosableValue<T>,
): field is { readonly status: "present"; readonly value: T } {
  return field.status === "present";
}

export function isZeroPaiseValue(
  field: DisclosableValue<number>,
): field is { readonly status: "present"; readonly value: 0 } {
  return field.status === "present" && field.value === 0;
}
