import {
  type CaseSnapshot,
  CaseSnapshotSchema,
  diffCalendarDays,
  isoDateToMonthKey,
  SNAPSHOT_SCHEMA_VERSION,
  type ValidationWarning,
} from "@/lib/contracts";
import { cashFlow, collections, obligations, quality } from "@/lib/finance";
import type { ImporterCase } from "./importer-format";

export const CASE_ID = "shree-ganesh-polymers";

function total<T>(rows: readonly T[], value: (row: T) => number): number {
  return rows.reduce((sum, row) => sum + value(row), 0);
}

function roundingWarning(
  voucherId: string,
  deltaPaise: number,
  isInvoice: boolean,
): ValidationWarning {
  return {
    code: "ONE_PAISA_ROUNDING",
    severity: "warning",
    affectedMetric: isInvoice
      ? "invoice_tax_reconciliation"
      : "voucher_reconciliation",
    message: "Source postings differ by one paisa. Original values are kept.",
    deltaPaise,
    ...(isInvoice ? { requiredCategory: "invoice_evidence" as const } : {}),
    containsRestrictedIdentifiers: true,
    sourceRefs: [
      { sourceType: isInvoice ? "invoice" : "voucher", sourceId: voucherId },
    ],
  };
}

/**
 * Maps the importer's private case onto the shared contract, then lets
 * CaseSnapshotSchema cross-check it. Customer, cash and debt figures come from
 * lib/finance so every screen uses the same calculation.
 *
 * The importer lists bill references once, under each invoice's settlements.
 * They are attached back to the customer posting here, and the contract then
 * verifies them against that posting's recorded amount.
 */
export function toCaseSnapshot(source: ImporterCase): CaseSnapshot {
  if (source.unallocatedReceipts.length > 0) {
    throw new Error("Unallocated receipts are not supported for this case");
  }
  if (source.buyers.some((buyer) => buyer.openingPaise !== 0)) {
    throw new Error("Customer opening balances are not supported for this case");
  }

  const cutoffDate = source.period.end;
  const invoiceById = new Map(source.invoices.map((i) => [i.invoiceId, i]));
  const settlementsByReceipt = Map.groupBy(
    source.invoices.flatMap((invoice) => invoice.settlements),
    (settlement) => settlement.receiptId,
  );
  const groupOf = (ledger: string) => source.accounts[ledger]?.group;

  const vouchers = Object.entries(source.vouchers).map(([voucherId, voucher]) => {
    const party = voucher.postings.find(
      (posting) => groupOf(posting.ledger) === "Sundry Debtors",
    )?.ledger;
    const bills =
      voucher.type === "Receipt"
        ? (settlementsByReceipt.get(voucherId) ?? []).map((settlement) => ({
            billRef: settlement.billRef,
            billType: "Agst Ref",
            amountPaise: settlement.paidPaise,
          }))
        : voucher.type === "Sales"
          ? [
              {
                billRef: invoiceById.get(voucherId)?.billRef ?? null,
                billType: "New Ref",
                amountPaise: -(invoiceById.get(voucherId)?.grossPaise ?? 0),
              },
            ]
          : [];
    // The contract allows part of a posting to stay unallocated. This case has
    // none, so any difference means the file was changed.
    if (
      bills.length > 0 &&
      total(bills, (bill) => bill.amountPaise) !==
        total(
          voucher.postings.filter((posting) => posting.ledger === party),
          (posting) => posting.signedPaise,
        )
    ) {
      throw new Error(`Customer posting does not match its bills: ${voucherId}`);
    }
    return {
      voucherId,
      voucherType: voucher.type,
      date: voucher.date,
      partyLedgerName: party ?? null,
      postings: voucher.postings.map((posting) => ({
        ledgerName: posting.ledger,
        amountPaise: posting.signedPaise,
        billAllocations: posting.ledger === party ? bills : [],
      })),
      imbalancePaise: total(voucher.postings, (p) => p.signedPaise),
    };
  });

  const invoices = source.invoices.map((invoice) => {
    const postings = source.vouchers[invoice.invoiceId]?.postings ?? [];
    const taxPaise = total(
      postings.filter((p) => groupOf(p.ledger) === "Duties & Taxes"),
      (p) => p.signedPaise,
    );
    const deltaPaise = invoice.netPaise + taxPaise - invoice.grossPaise;
    const paidPaise = total(invoice.settlements, (s) => s.paidPaise);
    const settledOn =
      invoice.outstandingPaise === 0
        ? (invoice.settlements.map((s) => s.paidOn).sort().at(-1) ?? null)
        : null;
    return {
      invoiceId: invoice.invoiceId,
      voucherId: invoice.invoiceId,
      customerId: invoice.buyer,
      customerName: invoice.buyer,
      issuedOn: invoice.issuedOn,
      netSalesPaise: invoice.netPaise,
      taxPaise,
      grossPaise: invoice.grossPaise,
      paidPaise,
      outstandingPaise: invoice.outstandingPaise,
      status:
        invoice.outstandingPaise === 0
          ? "paid"
          : paidPaise > 0
            ? "partial"
            : "unpaid",
      settledOn,
      settlementDays:
        settledOn === null ? null : diffCalendarDays(invoice.issuedOn, settledOn),
      ageDaysAtCutoff: diffCalendarDays(invoice.issuedOn, cutoffDate),
      allocations: invoice.settlements.map((settlement) => ({
        receiptId: settlement.receiptId,
        voucherId: settlement.receiptId,
        invoiceId: settlement.billRef,
        customerId: settlement.buyer,
        customerName: settlement.buyer,
        allocatedOn: settlement.paidOn,
        amountPaise: settlement.paidPaise,
      })),
      warnings: deltaPaise
        ? [roundingWarning(invoice.invoiceId, deltaPaise, true)]
        : [],
    };
  });

  const customers = collections(source).value.rows.map((row) => {
    const bills = invoices.filter((i) => i.customerId === row.name);
    return {
      customerId: row.name,
      customerName: row.name,
      netSalesPaise: row.netSalesPaise,
      grossBilledPaise: total(bills, (i) => i.grossPaise),
      receivedPaise: total(bills, (i) => i.paidPaise),
      outstandingPaise: row.openPaise,
      olderThan60DaysPaise: row.over60Paise,
      openInvoiceCount: row.openCount,
      oldestOpenAgeDays: row.oldestDays,
      oldestOpenIssuedOn: row.oldestOpenDate,
      medianSettlementDays: row.medianPaidDays,
    };
  });

  const monthlySales = source.monthlySales.map(({ month, netSalesPaise }) => {
    const bills = invoices.filter((i) => isoDateToMonthKey(i.issuedOn) === month);
    const customerSalesPaise: Record<string, number> = {};
    for (const bill of bills) {
      customerSalesPaise[bill.customerName] =
        (customerSalesPaise[bill.customerName] ?? 0) + bill.netSalesPaise;
    }
    return {
      month,
      netSalesPaise,
      grossSalesPaise: total(bills, (i) => i.grossPaise),
      invoiceCount: bills.length,
      customerSalesPaise,
    };
  });

  const flow = cashFlow(source).value;
  const monthlyCash = flow.monthly.map((row) => {
    const lowest = flow.daily
      .filter((day) => isoDateToMonthKey(day.date) === row.month)
      .reduce((a, b) => (a.closingPaise <= b.closingPaise ? a : b));
    const loanPayments = source.debtEntries.filter(
      (entry) => isoDateToMonthKey(entry.date) === row.month,
    );
    return {
      month: row.month,
      openingCashPaise: row.openingPaise,
      receiptsPaise: row.inflowPaise,
      paymentsPaise: row.outflowPaise,
      closingCashPaise: row.closingPaise,
      principalPaidPaise: total(loanPayments, (e) => e.principalPaidPaise),
      interestPaidPaise: total(loanPayments, (e) => e.interestPaidPaise),
      lowestDailyCashPaise: lowest.closingPaise,
      lowestDailyCashDate: lowest.date,
    };
  });

  const debt = obligations(source).value;
  const issues = new Set(quality(source).value.issues.map((issue) => issue.code));
  const warnings: ValidationWarning[] = source.warnings.map((warning) => {
    if (warning.code !== "rounding" || warning.differencePaise === undefined) {
      throw new Error(`Unsupported importer warning: ${warning.code}`);
    }
    return roundingWarning(
      warning.voucherId,
      warning.differencePaise,
      invoiceById.has(warning.voucherId),
    );
  });
  if (issues.has("termsUnknown")) {
    warnings.push({
      code: "MISSING_PAYMENT_TERMS",
      severity: "warning",
      affectedMetric: "unpaid_bills_ageing",
      message: "The export has no payment due dates. Ages count from issue date.",
      requiredCategory: "unpaid_bills",
      containsRestrictedIdentifiers: false,
      sourceRefs: [],
    });
  }
  if (issues.has("openingGap")) {
    warnings.push({
      code: "INCOMPLETE_OPENING_STATEMENT",
      severity: "warning",
      affectedMetric: "debt_and_cash_opening",
      message: "Opening ledger balances do not form a balanced statement.",
      deltaPaise: source.openingLedgerDifferencePaise,
      requiredCategory: "debt_and_cash",
      containsRestrictedIdentifiers: false,
      sourceRefs: [],
    });
  }
  if (issues.has("identity")) {
    warnings.push({
      code: "IDENTITY_MISMATCH",
      severity: "warning",
      affectedMetric: "applicant_identity",
      message: "The capital account carries a different name from the applicant.",
      containsRestrictedIdentifiers: true,
      sourceRefs: [],
    });
  }

  return CaseSnapshotSchema.parse({
    schemaVersion: SNAPSHOT_SCHEMA_VERSION,
    caseId: CASE_ID,
    businessName: source.company,
    source: {
      fileName: "shree_ganesh_polymers_tally.xml",
      sha256: source.sourceSha256,
    },
    reportingPeriod: {
      startDate: source.period.start,
      endDate: source.period.end,
      cutoffDate,
      lastTransactionDate: vouchers.map((v) => v.date).sort().at(-1),
    },
    recordCounts: {
      ledgers: Object.keys(source.accounts).length,
      stockItems: source.stock.length,
      vouchers: vouchers.length,
      salesVouchers: source.counts.Sales,
      purchaseVouchers: source.counts.Purchase,
      receiptVouchers: source.counts.Receipt,
      paymentVouchers: source.counts.Payment,
    },
    accounts: Object.entries(source.accounts).map(([name, account]) => ({
      name,
      parentGroup: account.group,
      openingBalancePaise: account.openingPaise,
    })),
    stockItems: source.stock.map((item) => ({
      name: item.name,
      openingValuePaise: item.openingPaise,
      closingValuePaise: item.closingPaise,
    })),
    vouchers,
    customers,
    invoices,
    monthlySales,
    monthlyCash,
    debt: {
      openingPrincipalPaise: debt.openingDebtPaise,
      principalPaidPaise: debt.principalPaidPaise,
      closingPrincipalPaise: debt.closingDebtPaise,
      interestPaidPaise: debt.interestPaidPaise,
      supplierPayablesPaise: debt.supplierClosingPaise,
    },
    warnings,
  });
}
