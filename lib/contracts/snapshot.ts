import { z } from "zod";
import { ValidationWarningSchema } from "./evidence";
import {
  type InvoiceRecord,
  InvoiceRecordSchema,
  InvoiceSettlementSummarySchema,
  UnallocatedReceiptSchema,
} from "./invoices";
import {
  LedgerAccountSchema,
  StockItemSchema,
  type VoucherRecord,
  VoucherRecordSchema,
} from "./ledger";
import {
  diffCalendarDays,
  IdentifierSchema,
  IsoDateSchema,
  isoDateToMonthKey,
  LoanRateBasisPointsSchema,
  LoanTermMonthsSchema,
  MonthKeySchema,
  nextMonthKey,
  NonNegativePaiseSchema,
  PositivePaiseSchema,
  type ReportingPeriod,
  ReportingPeriodSchema,
  Sha256HexSchema,
  SignedPaiseSchema,
  SnapshotVersionSchema,
} from "./primitives";

export const CustomerSummarySchema = z
  .object({
    customerId: IdentifierSchema,
    customerName: z.string().min(1),
    netSalesPaise: NonNegativePaiseSchema,
    grossBilledPaise: NonNegativePaiseSchema,
    receivedPaise: NonNegativePaiseSchema,
    outstandingPaise: NonNegativePaiseSchema,
    olderThan60DaysPaise: NonNegativePaiseSchema,
    openInvoiceCount: z.number().int().min(0),
    oldestOpenAgeDays: z.number().int().min(0).nullable(),
    oldestOpenIssuedOn: IsoDateSchema.nullable(),
    medianSettlementDays: z.number().min(0).finite().nullable(),
  })
  .superRefine((cust, ctx) => {
    if (cust.olderThan60DaysPaise > cust.outstandingPaise) {
      ctx.addIssue({
        code: "custom",
        path: ["olderThan60DaysPaise"],
        message: "olderThan60DaysPaise cannot exceed total outstandingPaise",
      });
    }
    if (cust.openInvoiceCount === 0) {
      if (
        cust.outstandingPaise !== 0 ||
        cust.oldestOpenAgeDays !== null ||
        cust.oldestOpenIssuedOn !== null
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["openInvoiceCount"],
          message:
            "Customer with zero open invoices must have 0 outstandingPaise and null open-age fields",
        });
      }
    } else if (
      cust.oldestOpenAgeDays === null ||
      cust.oldestOpenIssuedOn === null
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["oldestOpenIssuedOn"],
        message:
          "Customer with open invoices must record oldestOpenAgeDays and oldestOpenIssuedOn",
      });
    }
  });
export type CustomerSummary = z.infer<typeof CustomerSummarySchema>;

export const MonthlySalesRecordSchema = z
  .object({
    month: MonthKeySchema,
    netSalesPaise: NonNegativePaiseSchema,
    grossSalesPaise: NonNegativePaiseSchema.optional(),
    invoiceCount: z.number().int().min(0),
    customerSalesPaise: z
      .record(z.string().min(1), NonNegativePaiseSchema)
      .optional(),
  })
  .superRefine((rec, ctx) => {
    if (rec.customerSalesPaise !== undefined) {
      const sum = Object.values(rec.customerSalesPaise).reduce(
        (acc, amount) => acc + amount,
        0,
      );
      if (sum !== rec.netSalesPaise) {
        ctx.addIssue({
          code: "custom",
          path: ["customerSalesPaise"],
          message: `Sum of customerSalesPaise (${sum}) must equal netSalesPaise (${rec.netSalesPaise})`,
        });
      }
    }
  });
export type MonthlySalesRecord = z.infer<typeof MonthlySalesRecordSchema>;

export const MonthlyCashFlowRecordSchema = z
  .object({
    month: MonthKeySchema,
    openingCashPaise: SignedPaiseSchema,
    receiptsPaise: NonNegativePaiseSchema,
    paymentsPaise: NonNegativePaiseSchema,
    closingCashPaise: SignedPaiseSchema,
    principalPaidPaise: NonNegativePaiseSchema.optional(),
    interestPaidPaise: NonNegativePaiseSchema.optional(),
    lowestDailyCashPaise: SignedPaiseSchema.optional(),
    lowestDailyCashDate: IsoDateSchema.optional(),
  })
  .superRefine((rec, ctx) => {
    const expectedClosing =
      rec.openingCashPaise + rec.receiptsPaise - rec.paymentsPaise;
    if (expectedClosing !== rec.closingCashPaise) {
      ctx.addIssue({
        code: "custom",
        path: ["closingCashPaise"],
        message: `openingCashPaise + receiptsPaise - paymentsPaise (${expectedClosing}) must equal closingCashPaise (${rec.closingCashPaise})`,
      });
    }
    if (
      rec.lowestDailyCashDate !== undefined &&
      isoDateToMonthKey(rec.lowestDailyCashDate) !== rec.month
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["lowestDailyCashDate"],
        message: `lowestDailyCashDate (${rec.lowestDailyCashDate}) must fall within month ${rec.month}`,
      });
    }
    if (
      rec.lowestDailyCashPaise !== undefined &&
      rec.lowestDailyCashPaise > rec.closingCashPaise
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["lowestDailyCashPaise"],
        message: "lowestDailyCashPaise cannot exceed closingCashPaise",
      });
    }
  });
export type MonthlyCashFlowRecord = z.infer<typeof MonthlyCashFlowRecordSchema>;

/**
 * Keeps term-loan debt strictly separate from supplier trade payables
 * per PROJECT-PLAN.md §7.
 */
export const DebtSummarySchema = z
  .object({
    openingPrincipalPaise: NonNegativePaiseSchema,
    principalPaidPaise: NonNegativePaiseSchema,
    closingPrincipalPaise: NonNegativePaiseSchema,
    interestPaidPaise: NonNegativePaiseSchema,
    supplierPayablesPaise: NonNegativePaiseSchema,
  })
  .superRefine((debt, ctx) => {
    if (
      debt.openingPrincipalPaise - debt.principalPaidPaise !==
      debt.closingPrincipalPaise
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["closingPrincipalPaise"],
        message:
          "openingPrincipalPaise - principalPaidPaise must equal closingPrincipalPaise",
      });
    }
  });
export type DebtSummary = z.infer<typeof DebtSummarySchema>;

export const LoanScenarioInputSchema = z.object({
  principalPaise: PositivePaiseSchema,
  annualRateBps: LoanRateBasisPointsSchema,
  termMonths: LoanTermMonthsSchema,
});
export type LoanScenarioInput = z.infer<typeof LoanScenarioInputSchema>;

export const SnapshotSourceMetadataSchema = z.object({
  fileName: z.string().min(1),
  sha256: Sha256HexSchema,
  generatedAt: z.string().min(1).optional(),
});
export type SnapshotSourceMetadata = z.infer<
  typeof SnapshotSourceMetadataSchema
>;

export const SnapshotRecordCountsSchema = z.object({
  ledgers: z.number().int().min(1),
  stockItems: z.number().int().min(0),
  vouchers: z.number().int().min(1),
  salesVouchers: z.number().int().min(1),
  purchaseVouchers: z.number().int().min(0),
  receiptVouchers: z.number().int().min(0),
  paymentVouchers: z.number().int().min(0),
});
export type SnapshotRecordCounts = z.infer<typeof SnapshotRecordCountsSchema>;

function getMaxAllowedTransactionDate(period: ReportingPeriod): string {
  return period.lastTransactionDate ?? period.cutoffDate;
}

function validateTransactionDateBounds(
  date: string,
  period: ReportingPeriod,
  path: Array<string | number>,
  label: string,
  ctx: z.RefinementCtx,
): void {
  const maxDate = getMaxAllowedTransactionDate(period);
  if (date < period.startDate || date > maxDate) {
    ctx.addIssue({
      code: "custom",
      path,
      message: `${label} (${date}) must lie within reporting window [${period.startDate}, ${maxDate}]`,
    });
  }
}

function validateMonthlySeriesWindow<TRecord extends { readonly month: string }>(
  records: readonly TRecord[],
  fieldName: string,
  period: ReportingPeriod,
  ctx: z.RefinementCtx,
): void {
  const startMonth = isoDateToMonthKey(period.startDate);
  const endMonth = isoDateToMonthKey(period.cutoffDate);
  const seenMonths = new Set<string>();

  records.forEach((record, idx) => {
    if (record.month < startMonth || record.month > endMonth) {
      ctx.addIssue({
        code: "custom",
        path: [fieldName, idx, "month"],
        message: `Monthly record ${record.month} lies outside reporting window [${startMonth}, ${endMonth}]`,
      });
    }
    if (seenMonths.has(record.month)) {
      ctx.addIssue({
        code: "custom",
        path: [fieldName, idx, "month"],
        message: `Duplicate monthly record for ${record.month}`,
      });
    }
    seenMonths.add(record.month);
  });
}

function validateInvoicesAgainstPeriod(
  invoices: readonly InvoiceRecord[],
  period: ReportingPeriod,
  ctx: z.RefinementCtx,
): void {
  const seenInvoiceIds = new Set<string>();

  invoices.forEach((inv, idx) => {
    if (seenInvoiceIds.has(inv.invoiceId)) {
      ctx.addIssue({
        code: "custom",
        path: ["invoices", idx, "invoiceId"],
        message: `Duplicate invoiceId ${inv.invoiceId}`,
      });
    }
    seenInvoiceIds.add(inv.invoiceId);

    validateTransactionDateBounds(
      inv.issuedOn,
      period,
      ["invoices", idx, "issuedOn"],
      "Invoice issue date",
      ctx,
    );

    if (inv.settledOn !== null) {
      validateTransactionDateBounds(
        inv.settledOn,
        period,
        ["invoices", idx, "settledOn"],
        "Invoice settlement date",
        ctx,
      );
    }

    const expectedAgeAtCutoff = diffCalendarDays(
      inv.issuedOn,
      period.cutoffDate,
    );
    if (expectedAgeAtCutoff >= 0 && inv.ageDaysAtCutoff !== expectedAgeAtCutoff) {
      ctx.addIssue({
        code: "custom",
        path: ["invoices", idx, "ageDaysAtCutoff"],
        message: `ageDaysAtCutoff (${inv.ageDaysAtCutoff}) must equal calendar days from issuedOn to cutoffDate (${expectedAgeAtCutoff})`,
      });
    }

    inv.allocations.forEach((alloc, allocIdx) => {
      validateTransactionDateBounds(
        alloc.allocatedOn,
        period,
        ["invoices", idx, "allocations", allocIdx, "allocatedOn"],
        "Receipt allocation date",
        ctx,
      );
    });
  });
}

/**
 * M1.3 / M1.7 checkpoint schema for Kartik's initial partial importer output
 * (one real matched invoice + monthly sales summary).
 */
export const M1CheckpointSnapshotSchema = z
  .object({
    schemaVersion: SnapshotVersionSchema,
    caseId: IdentifierSchema,
    businessName: z.string().min(1),
    source: SnapshotSourceMetadataSchema,
    reportingPeriod: ReportingPeriodSchema,
    sampleMatchedInvoice: InvoiceSettlementSummarySchema,
    monthlySales: z.array(MonthlySalesRecordSchema).min(1),
    invoices: z.array(InvoiceRecordSchema).optional(),
    warnings: z.array(ValidationWarningSchema).default([]),
  })
  .superRefine((snapshot, ctx) => {
    const { sampleMatchedInvoice } = snapshot;

    validateTransactionDateBounds(
      sampleMatchedInvoice.issuedOn,
      snapshot.reportingPeriod,
      ["sampleMatchedInvoice", "issuedOn"],
      "Sample invoice issue date",
      ctx,
    );
    if (sampleMatchedInvoice.paidOn !== null) {
      validateTransactionDateBounds(
        sampleMatchedInvoice.paidOn,
        snapshot.reportingPeriod,
        ["sampleMatchedInvoice", "paidOn"],
        "Sample invoice paid date",
        ctx,
      );
    }

    validateMonthlySeriesWindow(
      snapshot.monthlySales,
      "monthlySales",
      snapshot.reportingPeriod,
      ctx,
    );

    if (snapshot.invoices !== undefined) {
      validateInvoicesAgainstPeriod(
        snapshot.invoices,
        snapshot.reportingPeriod,
        ctx,
      );

      const matchingFull = snapshot.invoices.find(
        (inv) => inv.invoiceId === sampleMatchedInvoice.invoiceId,
      );
      if (matchingFull) {
        if (
          matchingFull.issuedOn !== sampleMatchedInvoice.issuedOn ||
          matchingFull.grossPaise !== sampleMatchedInvoice.grossPaise ||
          matchingFull.paidPaise !== sampleMatchedInvoice.paidPaise ||
          matchingFull.outstandingPaise !==
            sampleMatchedInvoice.outstandingPaise
        ) {
          ctx.addIssue({
            code: "custom",
            path: ["sampleMatchedInvoice"],
            message:
              "sampleMatchedInvoice amounts and issue date must agree with the matching record in invoices",
          });
        }

        if (matchingFull.paidPaise === 0) {
          if (sampleMatchedInvoice.receiptId !== null) {
            ctx.addIssue({
              code: "custom",
              path: ["sampleMatchedInvoice", "receiptId"],
              message:
                "sampleMatchedInvoice receiptId must be null when matching detailed invoice is unpaid",
            });
          }
          if (sampleMatchedInvoice.paidOn !== null) {
            ctx.addIssue({
              code: "custom",
              path: ["sampleMatchedInvoice", "paidOn"],
              message:
                "sampleMatchedInvoice paidOn must be null when matching detailed invoice is unpaid",
            });
          }
        } else if (matchingFull.allocations.length > 0) {
          const latestAllocatedOn = matchingFull.allocations.reduce(
            (latest, alloc) =>
              alloc.allocatedOn > latest ? alloc.allocatedOn : latest,
            matchingFull.allocations[0]!.allocatedOn,
          );
          const expectedPaidOn = matchingFull.settledOn ?? latestAllocatedOn;

          if (sampleMatchedInvoice.paidOn !== expectedPaidOn) {
            ctx.addIssue({
              code: "custom",
              path: ["sampleMatchedInvoice", "paidOn"],
              message: `sampleMatchedInvoice paidOn (${sampleMatchedInvoice.paidOn}) contradicts detailed invoice settlement/allocation date (${expectedPaidOn})`,
            });
          }

          const hasMatchingReceiptOnDate =
            sampleMatchedInvoice.receiptId !== null &&
            matchingFull.allocations.some(
              (alloc) =>
                alloc.receiptId === sampleMatchedInvoice.receiptId &&
                alloc.allocatedOn === expectedPaidOn,
            );

          if (!hasMatchingReceiptOnDate) {
            ctx.addIssue({
              code: "custom",
              path: ["sampleMatchedInvoice", "receiptId"],
              message: `sampleMatchedInvoice receiptId (${sampleMatchedInvoice.receiptId}) contradicts detailed invoice allocations`,
            });
          }
        }
      }
    }
  });
export type M1CheckpointSnapshot = z.infer<typeof M1CheckpointSnapshotSchema>;

interface ReceiptUsageRecord {
  readonly voucher: VoucherRecord;
  readonly voucherIndex: number;
  customerName: string | null;
  readonly invoiceClaimsByBillRef: Map<
    string,
    { amountPaise: number; path: Array<string | number> }
  >;
  totalInvoiceClaimedPaise: number;
  unallocatedClaimedPaise: number;
  unallocatedPath: Array<string | number> | null;
}

/**
 * Complete private case snapshot schema for data/generated/case.json.
 * Rejects empty or contradictory collections, verifies recordCounts parity,
 * and reconciles every receipt allocation and unallocated balance against
 * genuine, unambiguous Receipt vouchers.
 */
export const CaseSnapshotSchema = z
  .object({
    schemaVersion: SnapshotVersionSchema,
    caseId: IdentifierSchema,
    businessName: z.string().min(1),
    source: SnapshotSourceMetadataSchema,
    reportingPeriod: ReportingPeriodSchema,
    recordCounts: SnapshotRecordCountsSchema,
    accounts: z.array(LedgerAccountSchema).min(1),
    stockItems: z.array(StockItemSchema).default([]),
    vouchers: z.array(VoucherRecordSchema).min(1),
    customers: z.array(CustomerSummarySchema).min(1),
    invoices: z.array(InvoiceRecordSchema).min(1),
    unallocatedReceipts: z.array(UnallocatedReceiptSchema).default([]),
    monthlySales: z.array(MonthlySalesRecordSchema).min(1),
    monthlyCash: z.array(MonthlyCashFlowRecordSchema).min(1),
    debt: DebtSummarySchema,
    warnings: z.array(ValidationWarningSchema).default([]),
  })
  .superRefine((snapshot, ctx) => {
    const {
      reportingPeriod,
      recordCounts,
      accounts,
      stockItems,
      vouchers,
      customers,
      invoices,
      unallocatedReceipts,
      monthlySales,
      monthlyCash,
    } = snapshot;

    // 1. Declared recordCounts vs actual collection lengths
    if (accounts.length !== recordCounts.ledgers) {
      ctx.addIssue({
        code: "custom",
        path: ["recordCounts", "ledgers"],
        message: `Declared ledgers count (${recordCounts.ledgers}) does not match accounts length (${accounts.length})`,
      });
    }
    if (stockItems.length !== recordCounts.stockItems) {
      ctx.addIssue({
        code: "custom",
        path: ["recordCounts", "stockItems"],
        message: `Declared stockItems count (${recordCounts.stockItems}) does not match stockItems length (${stockItems.length})`,
      });
    }
    if (vouchers.length !== recordCounts.vouchers) {
      ctx.addIssue({
        code: "custom",
        path: ["recordCounts", "vouchers"],
        message: `Declared vouchers count (${recordCounts.vouchers}) does not match vouchers length (${vouchers.length})`,
      });
    }

    const voucherTypeCounts = {
      Sales: 0,
      Purchase: 0,
      Receipt: 0,
      Payment: 0,
    };
    const seenVoucherIds = new Set<string>();
    const vouchersById = new Map<string, VoucherRecord>();
    const voucherIndexById = new Map<string, number>();
    const vouchersByIdentifier = new Map<string, VoucherRecord[]>();

    function registerVoucherIdentifier(
      identifier: string,
      voucher: VoucherRecord,
    ): void {
      const existing = vouchersByIdentifier.get(identifier);
      if (!existing) {
        vouchersByIdentifier.set(identifier, [voucher]);
      } else if (!existing.includes(voucher)) {
        existing.push(voucher);
      }
    }

    vouchers.forEach((v, idx) => {
      if (seenVoucherIds.has(v.voucherId)) {
        ctx.addIssue({
          code: "custom",
          path: ["vouchers", idx, "voucherId"],
          message: `Duplicate voucherId ${v.voucherId}`,
        });
      } else {
        seenVoucherIds.add(v.voucherId);
        vouchersById.set(v.voucherId, v);
        voucherIndexById.set(v.voucherId, idx);
      }

      registerVoucherIdentifier(v.voucherId, v);
      if (v.voucherNumber !== undefined) {
        registerVoucherIdentifier(v.voucherNumber, v);
      }

      validateTransactionDateBounds(
        v.date,
        reportingPeriod,
        ["vouchers", idx, "date"],
        "Voucher date",
        ctx,
      );

      if (v.voucherType in voucherTypeCounts) {
        voucherTypeCounts[v.voucherType as keyof typeof voucherTypeCounts] += 1;
      }
    });

    if (voucherTypeCounts.Sales !== recordCounts.salesVouchers) {
      ctx.addIssue({
        code: "custom",
        path: ["recordCounts", "salesVouchers"],
        message: `Declared salesVouchers (${recordCounts.salesVouchers}) does not match Sales vouchers (${voucherTypeCounts.Sales})`,
      });
    }
    if (voucherTypeCounts.Purchase !== recordCounts.purchaseVouchers) {
      ctx.addIssue({
        code: "custom",
        path: ["recordCounts", "purchaseVouchers"],
        message: `Declared purchaseVouchers (${recordCounts.purchaseVouchers}) does not match Purchase vouchers (${voucherTypeCounts.Purchase})`,
      });
    }
    if (voucherTypeCounts.Receipt !== recordCounts.receiptVouchers) {
      ctx.addIssue({
        code: "custom",
        path: ["recordCounts", "receiptVouchers"],
        message: `Declared receiptVouchers (${recordCounts.receiptVouchers}) does not match Receipt vouchers (${voucherTypeCounts.Receipt})`,
      });
    }
    if (voucherTypeCounts.Payment !== recordCounts.paymentVouchers) {
      ctx.addIssue({
        code: "custom",
        path: ["recordCounts", "paymentVouchers"],
        message: `Declared paymentVouchers (${recordCounts.paymentVouchers}) does not match Payment vouchers (${voucherTypeCounts.Payment})`,
      });
    }
    if (invoices.length !== recordCounts.salesVouchers) {
      ctx.addIssue({
        code: "custom",
        path: ["invoices"],
        message: `Invoices length (${invoices.length}) must match salesVouchers count (${recordCounts.salesVouchers})`,
      });
    }

    // 2. Unique accounts, stock items, and customers
    const seenAccountNames = new Set<string>();
    accounts.forEach((acct, idx) => {
      if (seenAccountNames.has(acct.name)) {
        ctx.addIssue({
          code: "custom",
          path: ["accounts", idx, "name"],
          message: `Duplicate ledger account name ${acct.name}`,
        });
      }
      seenAccountNames.add(acct.name);
    });

    const seenStockNames = new Set<string>();
    stockItems.forEach((item, idx) => {
      if (seenStockNames.has(item.name)) {
        ctx.addIssue({
          code: "custom",
          path: ["stockItems", idx, "name"],
          message: `Duplicate stock item name ${item.name}`,
        });
      }
      seenStockNames.add(item.name);
    });

    const customersById = new Map<string, (typeof customers)[number]>();
    const seenCustomerNames = new Set<string>();
    customers.forEach((cust, idx) => {
      if (customersById.has(cust.customerId)) {
        ctx.addIssue({
          code: "custom",
          path: ["customers", idx, "customerId"],
          message: `Duplicate customerId ${cust.customerId}`,
        });
      }
      if (seenCustomerNames.has(cust.customerName)) {
        ctx.addIssue({
          code: "custom",
          path: ["customers", idx, "customerName"],
          message: `Duplicate customerName ${cust.customerName}`,
        });
      }
      customersById.set(cust.customerId, cust);
      seenCustomerNames.add(cust.customerName);

      if (cust.oldestOpenIssuedOn !== null) {
        validateTransactionDateBounds(
          cust.oldestOpenIssuedOn,
          reportingPeriod,
          ["customers", idx, "oldestOpenIssuedOn"],
          "Customer oldestOpenIssuedOn",
          ctx,
        );
        const expectedOldestAge = diffCalendarDays(
          cust.oldestOpenIssuedOn,
          reportingPeriod.cutoffDate,
        );
        if (
          expectedOldestAge >= 0 &&
          cust.oldestOpenAgeDays !== expectedOldestAge
        ) {
          ctx.addIssue({
            code: "custom",
            path: ["customers", idx, "oldestOpenAgeDays"],
            message: `oldestOpenAgeDays (${cust.oldestOpenAgeDays}) must equal calendar days from oldestOpenIssuedOn to cutoffDate (${expectedOldestAge})`,
          });
        }
      }
    });

    // Helper: resolve receiptId / optional voucherId unambiguously to a Receipt voucher
    function resolveReceiptVoucherReference(
      ref: {
        readonly receiptId: string;
        readonly voucherId?: string | undefined;
      },
      basePath: Array<string | number>,
    ): VoucherRecord | null {
      let receiptCandidate: VoucherRecord | null = null;
      let hasError = false;

      const receiptMatches = vouchersByIdentifier.get(ref.receiptId) ?? [];
      if (receiptMatches.length === 0) {
        ctx.addIssue({
          code: "custom",
          path: [...basePath, "receiptId"],
          message: `Referenced receiptId (${ref.receiptId}) does not exist in vouchers`,
        });
        hasError = true;
      } else if (receiptMatches.length > 1) {
        ctx.addIssue({
          code: "custom",
          path: [...basePath, "receiptId"],
          message: `Ambiguous receiptId (${ref.receiptId}) matches ${receiptMatches.length} vouchers`,
        });
        hasError = true;
      } else {
        const singleMatch = receiptMatches[0]!;
        if (singleMatch.voucherType !== "Receipt") {
          ctx.addIssue({
            code: "custom",
            path: [...basePath, "receiptId"],
            message: `Referenced receiptId (${ref.receiptId}) resolves to a ${singleMatch.voucherType} voucher, expected Receipt`,
          });
          hasError = true;
        } else {
          receiptCandidate = singleMatch;
        }
      }

      if (ref.voucherId !== undefined) {
        const exactById = vouchersById.get(ref.voucherId);
        const idMatches = vouchersByIdentifier.get(ref.voucherId) ?? [];

        if (!exactById) {
          ctx.addIssue({
            code: "custom",
            path: [...basePath, "voucherId"],
            message: `Referenced voucherId (${ref.voucherId}) does not exist in vouchers`,
          });
          hasError = true;
        } else if (idMatches.length > 1) {
          ctx.addIssue({
            code: "custom",
            path: [...basePath, "voucherId"],
            message: `Ambiguous voucherId (${ref.voucherId}) collides with another voucher identifier`,
          });
          hasError = true;
        } else if (exactById.voucherType !== "Receipt") {
          ctx.addIssue({
            code: "custom",
            path: [...basePath, "voucherId"],
            message: `Referenced voucherId (${ref.voucherId}) resolves to a ${exactById.voucherType} voucher, expected Receipt`,
          });
          hasError = true;
        } else if (receiptCandidate && exactById !== receiptCandidate) {
          ctx.addIssue({
            code: "custom",
            path: [...basePath, "voucherId"],
            message: `Allocation voucherId (${ref.voucherId}) and receiptId (${ref.receiptId}) identify different Receipt vouchers (${exactById.voucherId} vs ${receiptCandidate.voucherId})`,
          });
          hasError = true;
        }
      }

      return hasError ? null : receiptCandidate;
    }

    const receiptUsageById = new Map<string, ReceiptUsageRecord>();

    function getOrCreateReceiptUsage(
      voucher: VoucherRecord,
    ): ReceiptUsageRecord {
      const existing = receiptUsageById.get(voucher.voucherId);
      if (existing) {
        return existing;
      }
      const created: ReceiptUsageRecord = {
        voucher,
        voucherIndex: voucherIndexById.get(voucher.voucherId) ?? 0,
        customerName: null,
        invoiceClaimsByBillRef: new Map(),
        totalInvoiceClaimedPaise: 0,
        unallocatedClaimedPaise: 0,
        unallocatedPath: null,
      };
      receiptUsageById.set(voucher.voucherId, created);
      return created;
    }

    // 3. Invoices, allocations, and receipt/customer cross-checks
    validateInvoicesAgainstPeriod(invoices, reportingPeriod, ctx);

    const salesByMonth = new Map<
      string,
      { count: number; netSalesPaise: number }
    >();

    invoices.forEach((inv, idx) => {
      const parentCustomer = customersById.get(inv.customerId);
      if (!parentCustomer) {
        ctx.addIssue({
          code: "custom",
          path: ["invoices", idx, "customerId"],
          message: `Invoice references unknown customerId ${inv.customerId}`,
        });
      } else if (parentCustomer.customerName !== inv.customerName) {
        ctx.addIssue({
          code: "custom",
          path: ["invoices", idx, "customerName"],
          message: `Invoice customerName (${inv.customerName}) does not match customer record (${parentCustomer.customerName})`,
        });
      }

      const monthKey = isoDateToMonthKey(inv.issuedOn);
      const prev = salesByMonth.get(monthKey) ?? { count: 0, netSalesPaise: 0 };
      salesByMonth.set(monthKey, {
        count: prev.count + 1,
        netSalesPaise: prev.netSalesPaise + inv.netSalesPaise,
      });

      const seenReceiptsOnThisInvoice = new Set<string>();

      inv.allocations.forEach((alloc, allocIdx) => {
        const allocBasePath = ["invoices", idx, "allocations", allocIdx];
        const receiptVoucher = resolveReceiptVoucherReference(
          alloc,
          allocBasePath,
        );
        if (!receiptVoucher) {
          return;
        }

        if (seenReceiptsOnThisInvoice.has(receiptVoucher.voucherId)) {
          ctx.addIssue({
            code: "custom",
            path: [...allocBasePath, "receiptId"],
            message: `Duplicate allocation of receipt voucher ${receiptVoucher.voucherId} on invoice ${inv.invoiceId}`,
          });
          return;
        }
        seenReceiptsOnThisInvoice.add(receiptVoucher.voucherId);

        if (
          receiptVoucher.partyLedgerName &&
          receiptVoucher.partyLedgerName !== inv.customerName
        ) {
          ctx.addIssue({
            code: "custom",
            path: [...allocBasePath, "receiptId"],
            message: `Receipt ${alloc.receiptId} belongs to ${receiptVoucher.partyLedgerName}, not ${inv.customerName}`,
          });
        }
        if (receiptVoucher.date !== alloc.allocatedOn) {
          ctx.addIssue({
            code: "custom",
            path: [...allocBasePath, "allocatedOn"],
            message: `Allocation date (${alloc.allocatedOn}) must match receipt voucher date (${receiptVoucher.date})`,
          });
        }

        const usage = getOrCreateReceiptUsage(receiptVoucher);
        if (
          usage.customerName !== null &&
          usage.customerName !== inv.customerName
        ) {
          ctx.addIssue({
            code: "custom",
            path: [...allocBasePath, "receiptId"],
            message: `Receipt ${receiptVoucher.voucherId} cannot be allocated across different customers (${usage.customerName} vs ${inv.customerName})`,
          });
        } else {
          usage.customerName = inv.customerName;
        }

        usage.invoiceClaimsByBillRef.set(inv.invoiceId, {
          amountPaise: alloc.amountPaise,
          path: [...allocBasePath, "amountPaise"],
        });
        usage.totalInvoiceClaimedPaise += alloc.amountPaise;
      });
    });

    unallocatedReceipts.forEach((rec, idx) => {
      const recBasePath = ["unallocatedReceipts", idx];

      validateTransactionDateBounds(
        rec.receivedOn,
        reportingPeriod,
        [...recBasePath, "receivedOn"],
        "Unallocated receipt date",
        ctx,
      );

      if (!seenCustomerNames.has(rec.customerName)) {
        ctx.addIssue({
          code: "custom",
          path: [...recBasePath, "customerName"],
          message: `Unallocated receipt references unknown customerName ${rec.customerName}`,
        });
      }
      if (rec.customerId !== undefined) {
        const cust = customersById.get(rec.customerId);
        if (!cust || cust.customerName !== rec.customerName) {
          ctx.addIssue({
            code: "custom",
            path: [...recBasePath, "customerId"],
            message: `Unallocated receipt customerId (${rec.customerId}) does not match customerName (${rec.customerName})`,
          });
        }
      }

      const receiptVoucher = resolveReceiptVoucherReference(rec, recBasePath);
      if (!receiptVoucher) {
        return;
      }

      if (
        receiptVoucher.partyLedgerName &&
        receiptVoucher.partyLedgerName !== rec.customerName
      ) {
        ctx.addIssue({
          code: "custom",
          path: [...recBasePath, "customerName"],
          message: `Receipt ${rec.receiptId} belongs to ${receiptVoucher.partyLedgerName}, not ${rec.customerName}`,
        });
      }
      if (receiptVoucher.date !== rec.receivedOn) {
        ctx.addIssue({
          code: "custom",
          path: [...recBasePath, "receivedOn"],
          message: `Unallocated receipt date (${rec.receivedOn}) must match receipt voucher date (${receiptVoucher.date})`,
        });
      }

      const usage = getOrCreateReceiptUsage(receiptVoucher);
      if (usage.unallocatedPath !== null) {
        ctx.addIssue({
          code: "custom",
          path: [...recBasePath, "receiptId"],
          message: `Duplicate unallocatedReceipts entry for receipt voucher ${receiptVoucher.voucherId}`,
        });
        return;
      }
      if (
        usage.customerName !== null &&
        usage.customerName !== rec.customerName
      ) {
        ctx.addIssue({
          code: "custom",
          path: [...recBasePath, "customerName"],
          message: `Unallocated receipt customer (${rec.customerName}) contradicts allocated customer (${usage.customerName}) on receipt ${receiptVoucher.voucherId}`,
        });
      } else {
        usage.customerName = rec.customerName;
      }

      usage.unallocatedClaimedPaise = rec.unallocatedPaise;
      usage.unallocatedPath = recBasePath;

      const customerPostings = receiptVoucher.postings.filter(
        (p) => p.ledgerName === rec.customerName,
      );
      const voucherCreditPaise = customerPostings.reduce(
        (sum, p) => sum + p.amountPaise,
        0,
      );
      if (
        customerPostings.length > 0 &&
        rec.totalReceivedPaise !== voucherCreditPaise
      ) {
        ctx.addIssue({
          code: "custom",
          path: [...recBasePath, "totalReceivedPaise"],
          message: `Unallocated receipt totalReceivedPaise (${rec.totalReceivedPaise}) must equal customer ledger credit posting (${voucherCreditPaise}) on receipt ${receiptVoucher.voucherId}`,
        });
      }
    });

    // 4. Reconcile every customer Receipt voucher against invoice allocations and unallocated balances
    vouchers.forEach((rv, vIdx) => {
      if (rv.voucherType !== "Receipt") {
        return;
      }

      const usage = receiptUsageById.get(rv.voucherId);
      const postedCustomerNames = Array.from(
        new Set(
          rv.postings
            .filter((p) => seenCustomerNames.has(p.ledgerName))
            .map((p) => p.ledgerName),
        ),
      );

      if (postedCustomerNames.length > 1) {
        ctx.addIssue({
          code: "custom",
          path: ["vouchers", vIdx, "postings"],
          message: `Receipt voucher ${rv.voucherId} posts to multiple customer ledgers (${postedCustomerNames.join(", ")})`,
        });
        return;
      }

      const customerName =
        usage?.customerName ??
        (rv.partyLedgerName && seenCustomerNames.has(rv.partyLedgerName)
          ? rv.partyLedgerName
          : postedCustomerNames[0] ?? null);

      if (!customerName) {
        return;
      }

      const customerPostings = rv.postings.filter(
        (p) => p.ledgerName === customerName,
      );
      if (customerPostings.length === 0) {
        ctx.addIssue({
          code: "custom",
          path: ["vouchers", vIdx, "postings"],
          message: `Receipt voucher ${rv.voucherId} has no posting for customer ledger ${customerName}`,
        });
        return;
      }

      if (customerPostings.some((p) => p.amountPaise <= 0)) {
        ctx.addIssue({
          code: "custom",
          path: ["vouchers", vIdx, "postings"],
          message: `Receipt voucher ${rv.voucherId} customer posting for ${customerName} must be a positive credit in paise`,
        });
        return;
      }

      // Only sum the customer credit postings (never sum both debit and credit sides of the voucher)
      const voucherCustomerCreditPaise = customerPostings.reduce(
        (sum, p) => sum + p.amountPaise,
        0,
      );

      const customerBillAllocs = customerPostings.flatMap(
        (p) => p.billAllocations,
      );
      const voucherByBillRef = new Map<string, number>();
      let onAccountOrAdvancePaise = 0;
      let totalBillAllocsPaise = 0;

      customerBillAllocs.forEach((billAlloc) => {
        if (billAlloc.amountPaise <= 0) {
          ctx.addIssue({
            code: "custom",
            path: ["vouchers", vIdx, "postings"],
            message: `Receipt voucher ${rv.voucherId} bill allocation (${billAlloc.billRef}) must be a positive credit in paise`,
          });
          return;
        }
        if (billAlloc.billType === "New Ref") {
          ctx.addIssue({
            code: "custom",
            path: ["vouchers", vIdx, "postings"],
            message: `Receipt voucher ${rv.voucherId} cannot create a 'New Ref' bill allocation (${billAlloc.billRef})`,
          });
          return;
        }

        totalBillAllocsPaise += billAlloc.amountPaise;

        if (
          billAlloc.billType === "On Account" ||
          billAlloc.billType === "Advance"
        ) {
          onAccountOrAdvancePaise += billAlloc.amountPaise;
        } else {
          voucherByBillRef.set(
            billAlloc.billRef,
            (voucherByBillRef.get(billAlloc.billRef) ?? 0) +
              billAlloc.amountPaise,
          );
        }
      });

      if (totalBillAllocsPaise > voucherCustomerCreditPaise) {
        ctx.addIssue({
          code: "custom",
          path: ["vouchers", vIdx, "postings"],
          message: `Receipt voucher ${rv.voucherId} bill allocations (${totalBillAllocsPaise}) exceed customer credit posting (${voucherCustomerCreditPaise})`,
        });
      }

      const claimedMap = usage?.invoiceClaimsByBillRef ?? new Map();

      for (const [billRef, claim] of claimedMap.entries()) {
        const voucherAllocatedForBill = voucherByBillRef.get(billRef) ?? 0;
        if (voucherAllocatedForBill === 0) {
          ctx.addIssue({
            code: "custom",
            path: claim.path,
            message: `Receipt voucher ${rv.voucherId} customer postings contain no bill allocation for invoice ${billRef}`,
          });
        } else if (voucherAllocatedForBill !== claim.amountPaise) {
          ctx.addIssue({
            code: "custom",
            path: claim.path,
            message: `Invoice ${billRef} claims ${claim.amountPaise} paise from receipt ${rv.voucherId}, but receipt bill allocation records ${voucherAllocatedForBill} paise`,
          });
        }
      }

      for (const [billRef, voucherAllocatedForBill] of voucherByBillRef.entries()) {
        if (!claimedMap.has(billRef)) {
          ctx.addIssue({
            code: "custom",
            path: ["vouchers", vIdx, "postings"],
            message: `Receipt voucher ${rv.voucherId} allocates ${voucherAllocatedForBill} paise to bill ${billRef}, which is not reflected in invoice allocations`,
          });
        }
      }

      const totalInvoiceClaimed = usage?.totalInvoiceClaimedPaise ?? 0;
      const totalUnallocatedClaimed = usage?.unallocatedClaimedPaise ?? 0;

      if (
        onAccountOrAdvancePaise > 0 &&
        onAccountOrAdvancePaise !== totalUnallocatedClaimed
      ) {
        ctx.addIssue({
          code: "custom",
          path: usage?.unallocatedPath ?? ["vouchers", vIdx, "postings"],
          message: `Receipt voucher ${rv.voucherId} On Account/Advance amount (${onAccountOrAdvancePaise}) must match unallocatedReceipts (${totalUnallocatedClaimed})`,
        });
      }

      if (
        totalInvoiceClaimed + totalUnallocatedClaimed !==
        voucherCustomerCreditPaise
      ) {
        ctx.addIssue({
          code: "custom",
          path: usage?.unallocatedPath ?? ["vouchers", vIdx, "postings"],
          message: `Receipt voucher ${rv.voucherId} customer credit (${voucherCustomerCreditPaise}) must equal allocated invoice amounts (${totalInvoiceClaimed}) plus unallocatedReceipts (${totalUnallocatedClaimed})`,
        });
      }
    });

    // 5. Monthly series bounds, uniqueness, and cross-collection totals
    validateMonthlySeriesWindow(
      monthlySales,
      "monthlySales",
      reportingPeriod,
      ctx,
    );
    validateMonthlySeriesWindow(
      monthlyCash,
      "monthlyCash",
      reportingPeriod,
      ctx,
    );

    const totalMonthlyInvoiceCount = monthlySales.reduce(
      (sum, m) => sum + m.invoiceCount,
      0,
    );
    const totalMonthlyNetSales = monthlySales.reduce(
      (sum, m) => sum + m.netSalesPaise,
      0,
    );
    const totalInvoiceNetSales = invoices.reduce(
      (sum, inv) => sum + inv.netSalesPaise,
      0,
    );

    if (totalMonthlyInvoiceCount !== invoices.length) {
      ctx.addIssue({
        code: "custom",
        path: ["monthlySales"],
        message: `Sum of monthlySales invoiceCount (${totalMonthlyInvoiceCount}) must match invoices length (${invoices.length})`,
      });
    }
    if (totalMonthlyNetSales !== totalInvoiceNetSales) {
      ctx.addIssue({
        code: "custom",
        path: ["monthlySales"],
        message: `Sum of monthlySales netSalesPaise (${totalMonthlyNetSales}) must match sum of invoices netSalesPaise (${totalInvoiceNetSales})`,
      });
    }

    monthlySales.forEach((ms, idx) => {
      const bucket = salesByMonth.get(ms.month) ?? {
        count: 0,
        netSalesPaise: 0,
      };
      if (
        ms.invoiceCount !== bucket.count ||
        ms.netSalesPaise !== bucket.netSalesPaise
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["monthlySales", idx],
          message: `monthlySales for ${ms.month} (count=${ms.invoiceCount}, net=${ms.netSalesPaise}) does not match invoices issued in ${ms.month} (count=${bucket.count}, net=${bucket.netSalesPaise})`,
        });
      }
    });

    monthlyCash.forEach((mc, idx) => {
      if (mc.lowestDailyCashDate !== undefined) {
        validateTransactionDateBounds(
          mc.lowestDailyCashDate,
          reportingPeriod,
          ["monthlyCash", idx, "lowestDailyCashDate"],
          "Monthly lowestDailyCashDate",
          ctx,
        );
      }
    });

    const sortedCash = [...monthlyCash].sort((a, b) =>
      a.month.localeCompare(b.month),
    );
    for (let i = 1; i < sortedCash.length; i += 1) {
      const prev = sortedCash[i - 1]!;
      const curr = sortedCash[i]!;
      if (
        nextMonthKey(prev.month) === curr.month &&
        curr.openingCashPaise !== prev.closingCashPaise
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["monthlyCash"],
          message: `Cash continuity mismatch: ${curr.month} openingCashPaise (${curr.openingCashPaise}) must equal ${prev.month} closingCashPaise (${prev.closingCashPaise})`,
        });
      }
    }
  });
export type CaseSnapshot = z.infer<typeof CaseSnapshotSchema>;
