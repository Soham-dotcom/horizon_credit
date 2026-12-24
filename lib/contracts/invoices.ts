import { z } from "zod";
import { ValidationWarningSchema } from "./evidence";
import {
  createDisclosableValueSchema,
  diffCalendarDays,
  IdentifierSchema,
  IsoDateSchema,
  NonNegativePaiseSchema,
  PositivePaiseSchema,
  RecordReliabilitySchema,
} from "./primitives";

/**
 * First shared handoff record from PROJECT-PLAN.md §13 and WORK-SPLIT.md §4.
 * Supports single-receipt settled bills as well as unpaid bills (null receiptId/paidOn).
 */
export const InvoiceSettlementSummarySchema = z
  .object({
    invoiceId: IdentifierSchema,
    issuedOn: IsoDateSchema,
    grossPaise: PositivePaiseSchema,
    receiptId: IdentifierSchema.nullable(),
    paidOn: IsoDateSchema.nullable(),
    paidPaise: NonNegativePaiseSchema,
    outstandingPaise: NonNegativePaiseSchema,
  })
  .superRefine((record, ctx) => {
    if (record.paidPaise + record.outstandingPaise !== record.grossPaise) {
      ctx.addIssue({
        code: "custom",
        path: ["outstandingPaise"],
        message:
          "paidPaise + outstandingPaise must equal grossPaise in integer paise",
      });
    }
    if (record.paidPaise === 0) {
      if (record.receiptId !== null || record.paidOn !== null) {
        ctx.addIssue({
          code: "custom",
          path: ["receiptId"],
          message:
            "Unpaid invoice summary (paidPaise === 0) must have null receiptId and paidOn",
        });
      }
    } else {
      if (record.receiptId === null || record.paidOn === null) {
        ctx.addIssue({
          code: "custom",
          path: ["paidOn"],
          message:
            "Paid or partially paid invoice summary requires receiptId and paidOn",
        });
      } else if (record.paidOn < record.issuedOn) {
        ctx.addIssue({
          code: "custom",
          path: ["paidOn"],
          message: "paidOn cannot precede issuedOn",
        });
      }
    }
  });
export type InvoiceSettlementSummary = z.infer<
  typeof InvoiceSettlementSummarySchema
>;

export const ReceiptAllocationSchema = z.object({
  receiptId: IdentifierSchema,
  voucherId: IdentifierSchema.optional(),
  invoiceId: IdentifierSchema,
  customerId: IdentifierSchema.optional(),
  customerName: z.string().min(1).optional(),
  allocatedOn: IsoDateSchema,
  amountPaise: PositivePaiseSchema,
});
export type ReceiptAllocation = z.infer<typeof ReceiptAllocationSchema>;

export const INVOICE_STATUSES = ["paid", "partial", "unpaid"] as const;
export const InvoiceStatusSchema = z.enum(INVOICE_STATUSES);
export type InvoiceStatus = z.infer<typeof InvoiceStatusSchema>;

export const AGE_BAND_KEYS = ["0_30", "31_60", "61_90", "91_plus"] as const;
export const AgeBandKeySchema = z.enum(AGE_BAND_KEYS);
export type AgeBandKey = z.infer<typeof AgeBandKeySchema>;

export const DisclosableDueDateSchema =
  createDisclosableValueSchema(IsoDateSchema);

/**
 * Full invoice contract with tax reconciliation and settlement invariants.
 *
 * Tax discrepancy sign convention:
 *   `taxDeltaPaise = (netSalesPaise + taxPaise) - grossPaise`
 * which matches the signed Tally sales voucher posting sum
 * (`-grossPaise + netSalesPaise + taxPaise`).
 * - `0`: exact reconciliation (no `ONE_PAISA_ROUNDING` warning permitted).
 * - `+1` or `-1`: allowed as `reliability: "verified"` only when an explicit
 *   `ONE_PAISA_ROUNDING` warning records `deltaPaise === taxDeltaPaise`.
 * - `|taxDeltaPaise| > 1`: rejected unless explicitly marked
 *   `reliability: "unreliable"` with an `error`-severity warning recording `deltaPaise`.
 */
export const InvoiceRecordSchema = z
  .object({
    invoiceId: IdentifierSchema,
    voucherId: IdentifierSchema.optional(),
    customerId: IdentifierSchema,
    customerName: z.string().min(1),
    issuedOn: IsoDateSchema,
    netSalesPaise: NonNegativePaiseSchema,
    taxPaise: NonNegativePaiseSchema,
    grossPaise: PositivePaiseSchema,
    paidPaise: NonNegativePaiseSchema,
    outstandingPaise: NonNegativePaiseSchema,
    status: InvoiceStatusSchema,
    settledOn: IsoDateSchema.nullable(),
    settlementDays: z.number().int().min(0).nullable(),
    ageDaysAtCutoff: z.number().int().min(0),
    dueDate: DisclosableDueDateSchema.default({
      status: "missing",
      reason: "Contractual due dates are not recorded in the Tally export",
    }),
    reliability: RecordReliabilitySchema.default("verified"),
    allocations: z.array(ReceiptAllocationSchema),
    warnings: z.array(ValidationWarningSchema).default([]),
  })
  .superRefine((inv, ctx) => {
    if (inv.paidPaise + inv.outstandingPaise !== inv.grossPaise) {
      ctx.addIssue({
        code: "custom",
        path: ["outstandingPaise"],
        message: "paidPaise + outstandingPaise must equal grossPaise",
      });
    }

    const taxDeltaPaise = inv.netSalesPaise + inv.taxPaise - inv.grossPaise;
    const roundingWarnings = inv.warnings.filter(
      (w) => w.code === "ONE_PAISA_ROUNDING",
    );

    if (taxDeltaPaise === 0) {
      if (roundingWarnings.length > 0) {
        ctx.addIssue({
          code: "custom",
          path: ["warnings"],
          message:
            "Balanced invoice (netSalesPaise + taxPaise === grossPaise) must not include a ONE_PAISA_ROUNDING warning",
        });
      }
      if (
        inv.reliability === "unreliable" &&
        !inv.warnings.some((w) => w.severity === "error")
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["reliability"],
          message:
            "Invoice marked unreliable must include an error-severity validation warning",
        });
      }
    } else if (Math.abs(taxDeltaPaise) === 1) {
      const hasMatchingDirectionWarning =
        roundingWarnings.length > 0 &&
        roundingWarnings.every((w) => w.deltaPaise === taxDeltaPaise);
      if (!hasMatchingDirectionWarning) {
        ctx.addIssue({
          code: "custom",
          path: ["warnings"],
          message: `One-paisa tax difference (${taxDeltaPaise}) requires a ONE_PAISA_ROUNDING warning with deltaPaise === ${taxDeltaPaise}`,
        });
      }
    } else {
      const hasErrorImbalanceWarning = inv.warnings.some(
        (w) =>
          w.severity === "error" &&
          (w.code === "VOUCHER_IMBALANCE" || w.code === "INVALID_AMOUNT") &&
          w.deltaPaise === taxDeltaPaise,
      );
      if (inv.reliability !== "unreliable" || !hasErrorImbalanceWarning) {
        ctx.addIssue({
          code: "custom",
          path: ["grossPaise"],
          message: `Tax reconciliation discrepancy of ${taxDeltaPaise} paise exceeds 1 paisa; reject or mark reliability: "unreliable" with a matching error warning`,
        });
      }
    }

    const allocatedTotal = inv.allocations.reduce(
      (sum, alloc) => sum + alloc.amountPaise,
      0,
    );
    if (allocatedTotal !== inv.paidPaise) {
      ctx.addIssue({
        code: "custom",
        path: ["allocations"],
        message: `Sum of receipt allocations (${allocatedTotal}) must equal paidPaise (${inv.paidPaise})`,
      });
    }

    inv.allocations.forEach((alloc, idx) => {
      if (alloc.invoiceId !== inv.invoiceId) {
        ctx.addIssue({
          code: "custom",
          path: ["allocations", idx, "invoiceId"],
          message: "Allocation invoiceId must match parent invoiceId",
        });
      }
      if (
        alloc.customerId !== undefined &&
        alloc.customerId !== inv.customerId
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["allocations", idx, "customerId"],
          message: "Allocation customerId must match parent invoice customerId",
        });
      }
      if (
        alloc.customerName !== undefined &&
        alloc.customerName !== inv.customerName
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["allocations", idx, "customerName"],
          message:
            "Allocation customerName must match parent invoice customerName",
        });
      }
      if (alloc.allocatedOn < inv.issuedOn) {
        ctx.addIssue({
          code: "custom",
          path: ["allocations", idx, "allocatedOn"],
          message: "Receipt allocation date cannot precede invoice issue date",
        });
      }
    });

    if (inv.status === "paid") {
      if (inv.outstandingPaise !== 0) {
        ctx.addIssue({
          code: "custom",
          path: ["status"],
          message: "Invoice marked paid must have outstandingPaise === 0",
        });
      }
      if (inv.settledOn === null || inv.settlementDays === null) {
        ctx.addIssue({
          code: "custom",
          path: ["settledOn"],
          message: "Paid invoice must record settledOn and settlementDays",
        });
      } else {
        if (inv.settledOn < inv.issuedOn) {
          ctx.addIssue({
            code: "custom",
            path: ["settledOn"],
            message: "settledOn cannot precede issuedOn",
          });
        }
        if (inv.allocations.length > 0) {
          const finalAllocatedOn = inv.allocations.reduce(
            (latest, alloc) =>
              alloc.allocatedOn > latest ? alloc.allocatedOn : latest,
            inv.allocations[0]!.allocatedOn,
          );
          if (inv.settledOn !== finalAllocatedOn) {
            ctx.addIssue({
              code: "custom",
              path: ["settledOn"],
              message: `settledOn (${inv.settledOn}) must match final allocation date (${finalAllocatedOn})`,
            });
          }
        }
        const expectedSettlementDays = diffCalendarDays(
          inv.issuedOn,
          inv.settledOn,
        );
        if (inv.settlementDays !== expectedSettlementDays) {
          ctx.addIssue({
            code: "custom",
            path: ["settlementDays"],
            message: `settlementDays (${inv.settlementDays}) must equal exact calendar days between issuedOn and settledOn (${expectedSettlementDays})`,
          });
        }
      }
    } else if (inv.status === "unpaid") {
      if (inv.paidPaise !== 0 || inv.outstandingPaise !== inv.grossPaise) {
        ctx.addIssue({
          code: "custom",
          path: ["status"],
          message:
            "Invoice marked unpaid must have paidPaise === 0 and outstandingPaise === grossPaise",
        });
      }
      if (inv.settledOn !== null || inv.settlementDays !== null) {
        ctx.addIssue({
          code: "custom",
          path: ["settledOn"],
          message: "Unpaid invoice cannot have settledOn or settlementDays",
        });
      }
    } else if (inv.status === "partial") {
      if (inv.paidPaise <= 0 || inv.outstandingPaise <= 0) {
        ctx.addIssue({
          code: "custom",
          path: ["status"],
          message:
            "Partially paid invoice must have positive paidPaise and positive outstandingPaise",
        });
      }
      if (inv.settledOn !== null || inv.settlementDays !== null) {
        ctx.addIssue({
          code: "custom",
          path: ["settledOn"],
          message:
            "Partially paid invoice cannot have final settledOn or settlementDays",
        });
      }
    }
  });
export type InvoiceRecord = z.infer<typeof InvoiceRecordSchema>;

export const UnallocatedReceiptSchema = z
  .object({
    receiptId: IdentifierSchema,
    voucherId: IdentifierSchema.optional(),
    customerId: IdentifierSchema.optional(),
    customerName: z.string().min(1),
    receivedOn: IsoDateSchema,
    totalReceivedPaise: PositivePaiseSchema,
    unallocatedPaise: PositivePaiseSchema,
  })
  .superRefine((rec, ctx) => {
    if (rec.unallocatedPaise > rec.totalReceivedPaise) {
      ctx.addIssue({
        code: "custom",
        path: ["unallocatedPaise"],
        message: "unallocatedPaise cannot exceed totalReceivedPaise",
      });
    }
  });
export type UnallocatedReceipt = z.infer<typeof UnallocatedReceiptSchema>;
