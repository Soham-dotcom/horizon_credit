import {
  type CaseSnapshot,
  CaseSnapshotSchema,
  type LoanApplication,
  LoanApplicationSchema,
  SNAPSHOT_SCHEMA_VERSION,
} from "@/lib/contracts";

export const SYNTHETIC_MEMBERSHIP = {
  caseId: "synth-case-001",
  ownerId: "user-owner-synth",
  lenderId: "user-lender-synth",
} as const;

export const RESTRICTED_BANK_NAME = "Synthetic Apex Bank - CA 8842";
export const RESTRICTED_CASH_NAME = "Synthetic Petty Cash Vault";
export const RESTRICTED_SUPPLIER_NAME = "Synthetic Granules Supplier LLP";
export const RESTRICTED_STOCK_NAME = "Synthetic Moulded Valve 12mm";
export const RESTRICTED_PURCHASE_VCH = "SYNTH-PUR-501";

/**
 * Adversarial abbreviated/free-text canary tokens that are NOT exact ledger names,
 * proving allowlist-driven filtering never leaks arbitrary raw strings.
 */
export const ADVERSARIAL_CANARY_TOKENS = [
  "CANARY-NICKNAME-ALPHA",
  "CANARY-ACCT-8842",
  "CANARY-METRIC-SECRET",
  "CANARY-REMEDY-SECRET",
  "CANARY-LABEL-SECRET",
  "CANARY-DUEDATE-SECRET",
] as const;

export const SYNTHETIC_CUSTOMERS = [
  { id: "cust-synth-alpha", name: "Synthetic Alpha Plastics" },
  { id: "cust-synth-beta", name: "Synthetic Beta Components" },
  { id: "cust-synth-gamma", name: "Synthetic Gamma Systems" },
  { id: "cust-synth-delta", name: "Synthetic Delta Assemblies" },
] as const;

export const SYNTHETIC_INVOICE_IDS = [
  "SYNTH/2601/001",
  "SYNTH/2608/002",
  "SYNTH/2610/003",
  "SYNTH/2611/004",
] as const;

export const SYNTHETIC_RECEIPT_IDS = ["SYNTH-RC-101"] as const;

export function buildSyntheticCaseSnapshot(): CaseSnapshot {
  return CaseSnapshotSchema.parse({
    schemaVersion: SNAPSHOT_SCHEMA_VERSION,
    caseId: SYNTHETIC_MEMBERSHIP.caseId,
    businessName: "Synthetic Precision Moulders",
    source: {
      fileName: "synthetic_export.xml",
      sha256: "d".repeat(64),
    },
    reportingPeriod: {
      startDate: "2025-12-01",
      endDate: "2026-11-30",
      cutoffDate: "2026-11-30",
      lastTransactionDate: "2026-11-29",
    },
    recordCounts: {
      ledgers: 9,
      stockItems: 1,
      vouchers: 6,
      salesVouchers: 4,
      purchaseVouchers: 1,
      receiptVouchers: 1,
      paymentVouchers: 0,
    },
    accounts: [
      {
        name: SYNTHETIC_CUSTOMERS[0].name,
        parentGroup: "Sundry Debtors",
        role: "customer",
        openingBalancePaise: 0,
      },
      {
        name: SYNTHETIC_CUSTOMERS[1].name,
        parentGroup: "Sundry Debtors",
        role: "customer",
        openingBalancePaise: 0,
      },
      {
        name: SYNTHETIC_CUSTOMERS[2].name,
        parentGroup: "Sundry Debtors",
        role: "customer",
        openingBalancePaise: 0,
      },
      {
        name: SYNTHETIC_CUSTOMERS[3].name,
        parentGroup: "Sundry Debtors",
        role: "customer",
        openingBalancePaise: 0,
      },
      {
        name: RESTRICTED_BANK_NAME,
        parentGroup: "Bank Accounts",
        role: "bank",
        openingBalancePaise: 150000000,
      },
      {
        name: RESTRICTED_CASH_NAME,
        parentGroup: "Cash-in-Hand",
        role: "cash",
        openingBalancePaise: 5000000,
      },
      {
        name: RESTRICTED_SUPPLIER_NAME,
        parentGroup: "Sundry Creditors",
        role: "supplier",
        openingBalancePaise: 0,
      },
      {
        name: "Sales - Synthetic Parts",
        parentGroup: "Sales Accounts",
        role: "sales",
        openingBalancePaise: 0,
      },
      {
        name: "Output GST 18%",
        parentGroup: "Duties & Taxes",
        role: "tax",
        openingBalancePaise: 0,
      },
    ],
    stockItems: [{ name: RESTRICTED_STOCK_NAME, unit: "Nos" }],
    vouchers: [
      {
        voucherId: SYNTHETIC_INVOICE_IDS[0],
        voucherNumber: SYNTHETIC_INVOICE_IDS[0],
        voucherType: "Sales",
        date: "2026-01-10",
        partyLedgerName: SYNTHETIC_CUSTOMERS[0].name,
        imbalancePaise: 1,
        postings: [
          { ledgerName: SYNTHETIC_CUSTOMERS[0].name, amountPaise: -59000000 },
          { ledgerName: "Sales - Synthetic Parts", amountPaise: 50000000 },
          { ledgerName: "Output GST 18%", amountPaise: 9000001 },
        ],
      },
      {
        voucherId: SYNTHETIC_RECEIPT_IDS[0],
        voucherNumber: SYNTHETIC_RECEIPT_IDS[0],
        voucherType: "Receipt",
        date: "2026-02-15",
        partyLedgerName: SYNTHETIC_CUSTOMERS[0].name,
        postings: [
          { ledgerName: RESTRICTED_BANK_NAME, amountPaise: -59000000 },
          {
            ledgerName: SYNTHETIC_CUSTOMERS[0].name,
            amountPaise: 59000000,
            billAllocations: [
              {
                billRef: SYNTHETIC_INVOICE_IDS[0],
                billType: "Agst Ref",
                amountPaise: 59000000,
              },
            ],
          },
        ],
      },
      {
        voucherId: SYNTHETIC_INVOICE_IDS[1],
        voucherNumber: SYNTHETIC_INVOICE_IDS[1],
        voucherType: "Sales",
        date: "2026-08-15",
        partyLedgerName: SYNTHETIC_CUSTOMERS[1].name,
        postings: [
          { ledgerName: SYNTHETIC_CUSTOMERS[1].name, amountPaise: -35400000 },
          { ledgerName: "Sales - Synthetic Parts", amountPaise: 30000000 },
          { ledgerName: "Output GST 18%", amountPaise: 5400000 },
        ],
      },
      {
        voucherId: SYNTHETIC_INVOICE_IDS[2],
        voucherNumber: SYNTHETIC_INVOICE_IDS[2],
        voucherType: "Sales",
        date: "2026-10-15",
        partyLedgerName: SYNTHETIC_CUSTOMERS[2].name,
        postings: [
          { ledgerName: SYNTHETIC_CUSTOMERS[2].name, amountPaise: -23600000 },
          { ledgerName: "Sales - Synthetic Parts", amountPaise: 20000000 },
          { ledgerName: "Output GST 18%", amountPaise: 3600000 },
        ],
      },
      {
        voucherId: SYNTHETIC_INVOICE_IDS[3],
        voucherNumber: SYNTHETIC_INVOICE_IDS[3],
        voucherType: "Sales",
        date: "2026-11-15",
        partyLedgerName: SYNTHETIC_CUSTOMERS[3].name,
        postings: [
          { ledgerName: SYNTHETIC_CUSTOMERS[3].name, amountPaise: -11800000 },
          { ledgerName: "Sales - Synthetic Parts", amountPaise: 10000000 },
          { ledgerName: "Output GST 18%", amountPaise: 1800000 },
        ],
      },
      {
        voucherId: RESTRICTED_PURCHASE_VCH,
        voucherNumber: RESTRICTED_PURCHASE_VCH,
        voucherType: "Purchase",
        date: "2026-02-01",
        partyLedgerName: RESTRICTED_SUPPLIER_NAME,
        postings: [
          { ledgerName: RESTRICTED_SUPPLIER_NAME, amountPaise: 10000000 },
          { ledgerName: "Sales - Synthetic Parts", amountPaise: -10000000 },
        ],
      },
    ],
    customers: [
      {
        customerId: SYNTHETIC_CUSTOMERS[0].id,
        customerName: SYNTHETIC_CUSTOMERS[0].name,
        netSalesPaise: 50000000,
        grossBilledPaise: 59000000,
        receivedPaise: 59000000,
        outstandingPaise: 0,
        olderThan60DaysPaise: 0,
        openInvoiceCount: 0,
        oldestOpenAgeDays: null,
        oldestOpenIssuedOn: null,
        medianSettlementDays: 36,
      },
      {
        customerId: SYNTHETIC_CUSTOMERS[1].id,
        customerName: SYNTHETIC_CUSTOMERS[1].name,
        netSalesPaise: 30000000,
        grossBilledPaise: 35400000,
        receivedPaise: 0,
        outstandingPaise: 35400000,
        olderThan60DaysPaise: 35400000,
        openInvoiceCount: 1,
        oldestOpenAgeDays: 107,
        oldestOpenIssuedOn: "2026-08-15",
        medianSettlementDays: null,
      },
      {
        customerId: SYNTHETIC_CUSTOMERS[2].id,
        customerName: SYNTHETIC_CUSTOMERS[2].name,
        netSalesPaise: 20000000,
        grossBilledPaise: 23600000,
        receivedPaise: 0,
        outstandingPaise: 23600000,
        olderThan60DaysPaise: 0,
        openInvoiceCount: 1,
        oldestOpenAgeDays: 46,
        oldestOpenIssuedOn: "2026-10-15",
        medianSettlementDays: null,
      },
      {
        customerId: SYNTHETIC_CUSTOMERS[3].id,
        customerName: SYNTHETIC_CUSTOMERS[3].name,
        netSalesPaise: 10000000,
        grossBilledPaise: 11800000,
        receivedPaise: 0,
        outstandingPaise: 11800000,
        olderThan60DaysPaise: 0,
        openInvoiceCount: 1,
        oldestOpenAgeDays: 15,
        oldestOpenIssuedOn: "2026-11-15",
        medianSettlementDays: null,
      },
    ],
    invoices: [
      {
        invoiceId: SYNTHETIC_INVOICE_IDS[0],
        voucherId: SYNTHETIC_INVOICE_IDS[0],
        customerId: SYNTHETIC_CUSTOMERS[0].id,
        customerName: SYNTHETIC_CUSTOMERS[0].name,
        issuedOn: "2026-01-10",
        netSalesPaise: 50000000,
        taxPaise: 9000001,
        grossPaise: 59000000,
        paidPaise: 59000000,
        outstandingPaise: 0,
        status: "paid",
        settledOn: "2026-02-15",
        settlementDays: 36,
        ageDaysAtCutoff: 324,
        dueDate: {
          status: "missing",
          reason: "Unfiltered note with CANARY-DUEDATE-SECRET and CANARY-ACCT-8842",
        },
        allocations: [
          {
            receiptId: SYNTHETIC_RECEIPT_IDS[0],
            voucherId: SYNTHETIC_RECEIPT_IDS[0],
            invoiceId: SYNTHETIC_INVOICE_IDS[0],
            customerId: SYNTHETIC_CUSTOMERS[0].id,
            customerName: SYNTHETIC_CUSTOMERS[0].name,
            allocatedOn: "2026-02-15",
            amountPaise: 59000000,
          },
        ],
        warnings: [
          {
            code: "ONE_PAISA_ROUNDING",
            severity: "warning",
            affectedMetric: "CANARY-METRIC-SECRET",
            message: `Tax posting on ${SYNTHETIC_INVOICE_IDS[0]} for CANARY-NICKNAME-ALPHA paid via CANARY-ACCT-8842 differs by +1 paisa.`,
            remedy: "Check CANARY-REMEDY-SECRET in bank statement.",
            deltaPaise: 1,
            requiredCategory: "invoice_evidence",
            containsRestrictedIdentifiers: false,
            sourceRefs: [
              {
                sourceType: "invoice",
                sourceId: SYNTHETIC_INVOICE_IDS[0],
                requiredCategory: "invoice_evidence",
                label: "Invoice ref with CANARY-LABEL-SECRET",
              },
            ],
          },
        ],
      },
      {
        invoiceId: SYNTHETIC_INVOICE_IDS[1],
        voucherId: SYNTHETIC_INVOICE_IDS[1],
        customerId: SYNTHETIC_CUSTOMERS[1].id,
        customerName: SYNTHETIC_CUSTOMERS[1].name,
        issuedOn: "2026-08-15",
        netSalesPaise: 30000000,
        taxPaise: 5400000,
        grossPaise: 35400000,
        paidPaise: 0,
        outstandingPaise: 35400000,
        status: "unpaid",
        settledOn: null,
        settlementDays: null,
        ageDaysAtCutoff: 107,
        allocations: [],
      },
      {
        invoiceId: SYNTHETIC_INVOICE_IDS[2],
        voucherId: SYNTHETIC_INVOICE_IDS[2],
        customerId: SYNTHETIC_CUSTOMERS[2].id,
        customerName: SYNTHETIC_CUSTOMERS[2].name,
        issuedOn: "2026-10-15",
        netSalesPaise: 20000000,
        taxPaise: 3600000,
        grossPaise: 23600000,
        paidPaise: 0,
        outstandingPaise: 23600000,
        status: "unpaid",
        settledOn: null,
        settlementDays: null,
        ageDaysAtCutoff: 46,
        allocations: [],
      },
      {
        invoiceId: SYNTHETIC_INVOICE_IDS[3],
        voucherId: SYNTHETIC_INVOICE_IDS[3],
        customerId: SYNTHETIC_CUSTOMERS[3].id,
        customerName: SYNTHETIC_CUSTOMERS[3].name,
        issuedOn: "2026-11-15",
        netSalesPaise: 10000000,
        taxPaise: 1800000,
        grossPaise: 11800000,
        paidPaise: 0,
        outstandingPaise: 11800000,
        status: "unpaid",
        settledOn: null,
        settlementDays: null,
        ageDaysAtCutoff: 15,
        allocations: [],
      },
    ],
    monthlySales: [
      {
        month: "2026-01",
        netSalesPaise: 50000000,
        invoiceCount: 1,
        customerSalesPaise: {
          [SYNTHETIC_CUSTOMERS[0].name]: 50000000,
        },
      },
      {
        month: "2026-08",
        netSalesPaise: 30000000,
        invoiceCount: 1,
        customerSalesPaise: {
          [SYNTHETIC_CUSTOMERS[1].name]: 30000000,
        },
      },
      {
        month: "2026-10",
        netSalesPaise: 20000000,
        invoiceCount: 1,
        customerSalesPaise: {
          [SYNTHETIC_CUSTOMERS[2].name]: 20000000,
        },
      },
      {
        month: "2026-11",
        netSalesPaise: 10000000,
        invoiceCount: 1,
        customerSalesPaise: {
          [SYNTHETIC_CUSTOMERS[3].name]: 10000000,
        },
      },
    ],
    monthlyCash: [
      {
        month: "2026-01",
        openingCashPaise: 155000000,
        receiptsPaise: 0,
        paymentsPaise: 25000000,
        closingCashPaise: 130000000,
      },
      {
        month: "2026-02",
        openingCashPaise: 130000000,
        receiptsPaise: 59000000,
        paymentsPaise: 15000000,
        closingCashPaise: 174000000,
      },
    ],
    debt: {
      openingPrincipalPaise: 200000000,
      principalPaidPaise: 60000000,
      closingPrincipalPaise: 140000000,
      interestPaidPaise: 18000000,
      supplierPayablesPaise: 10000000,
    },
    warnings: [
      {
        code: "ONE_PAISA_ROUNDING",
        severity: "warning",
        affectedMetric: "CANARY-METRIC-SECRET",
        message: `Rounding +1 paisa observed on ${SYNTHETIC_INVOICE_IDS[0]} (CANARY-NICKNAME-ALPHA) paid into CANARY-ACCT-8842 (${RESTRICTED_BANK_NAME}).`,
        remedy: `Check CANARY-REMEDY-SECRET in ${RESTRICTED_BANK_NAME} and supplier ledger ${RESTRICTED_SUPPLIER_NAME}.`,
        deltaPaise: 1,
        requiredCategory: "monthly_sales",
        containsRestrictedIdentifiers: false,
        sourceRefs: [
          {
            sourceType: "derived",
            sourceId: "monthly-sales-summary",
            requiredCategory: "monthly_sales",
            label: "Monthly summary with CANARY-LABEL-SECRET",
          },
          {
            sourceType: "invoice",
            sourceId: SYNTHETIC_INVOICE_IDS[0],
            requiredCategory: "invoice_evidence",
            label: "Invoice with CANARY-LABEL-SECRET",
          },
          {
            sourceType: "ledger",
            sourceId: RESTRICTED_BANK_NAME,
            requiredCategory: "debt_and_cash",
          },
          {
            sourceType: "voucher",
            sourceId: RESTRICTED_PURCHASE_VCH,
            requiredCategory: "debt_and_cash",
          },
        ],
      },
      {
        code: "MISSING_PAYMENT_TERMS",
        severity: "info",
        affectedMetric: "unpaid_bills_ageing",
        message: `Payment terms unavailable for ${SYNTHETIC_CUSTOMERS[1].name} bill ${SYNTHETIC_INVOICE_IDS[1]}.`,
        requiredCategory: "unpaid_bills",
        containsRestrictedIdentifiers: true,
        sourceRefs: [
          {
            sourceType: "invoice",
            sourceId: SYNTHETIC_INVOICE_IDS[1],
            requiredCategory: "invoice_evidence",
          },
        ],
      },
      {
        code: "INCOMPLETE_OPENING_STATEMENT",
        severity: "warning",
        affectedMetric: "debt_and_cash_opening",
        message: `Verify bank balance on ${RESTRICTED_BANK_NAME} and supplier payable for ${RESTRICTED_SUPPLIER_NAME}.`,
        requiredCategory: "debt_and_cash",
        containsRestrictedIdentifiers: true,
        sourceRefs: [
          {
            sourceType: "ledger",
            sourceId: RESTRICTED_BANK_NAME,
            requiredCategory: "debt_and_cash",
          },
        ],
      },
    ],
  });
}

export function buildSyntheticApplication(
  overrides: Partial<LoanApplication> = {},
): LoanApplication {
  return LoanApplicationSchema.parse({
    applicationId: "synth-app-001",
    caseId: SYNTHETIC_MEMBERSHIP.caseId,
    ownerId: SYNTHETIC_MEMBERSHIP.ownerId,
    lenderId: SYNTHETIC_MEMBERSHIP.lenderId,
    purpose: "Synthetic injection moulding machine",
    terms: {
      principalPaise: 450000000,
      annualRateBps: 1200,
      termMonths: 60,
    },
    status: "under_review",
    snapshotVersion: SNAPSHOT_SCHEMA_VERSION,
    applicationRevision: 2,
    scopeRevision: 1,
    grantedCategories: [],
    requests: [],
    decision: null,
    decisionDraftFlaggedForReview: false,
    timeline: [],
    createdAt: "2026-12-24T10:00:00Z",
    updatedAt: "2026-12-24T10:30:00Z",
    ...overrides,
  });
}
