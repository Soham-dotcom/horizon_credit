import { describe, expect, it } from "vitest";
import {
  BasisPointsSchema,
  CaseSnapshotSchema,
  createMetricEnvelopeSchema,
  CustomerSummarySchema,
  DebtSummarySchema,
  DisclosableSignedPaiseSchema,
  IdentifierSchema,
  invalidValue,
  InvoiceRecordSchema,
  InvoiceSettlementSummarySchema,
  IsoDateSchema,
  isPresentValue,
  isZeroPaiseValue,
  LoanScenarioInputSchema,
  M1CheckpointSnapshotSchema,
  missingValue,
  MonthlyCashFlowRecordSchema,
  MonthlySalesRecordSchema,
  MonthKeySchema,
  NonNegativePaiseSchema,
  presentValue,
  ReportingPeriodSchema,
  SNAPSHOT_SCHEMA_VERSION,
  SignedPaiseSchema,
  VoucherRecordSchema,
  withheldValue,
} from "@/lib/contracts";

const VERIFIED_REPORTING_PERIOD = {
  startDate: "2025-12-01",
  endDate: "2026-11-30",
  cutoffDate: "2026-11-30",
  lastTransactionDate: "2026-11-29",
} as const;

const MAY_2026_BUYER_SALES_PAISE = {
  "Ashoka Auto Components Pvt Ltd": 123894600,
  "Deccan Engineering Works": 75900200,
  "Meridian Packaging LLP": 55752500,
  "Bharat Rail Fabrication": 40046400,
  "Sunrise Agro Equipment": 39239800,
  "Kaveri Pumps Pvt Ltd": 36102600,
  "Nordwind Appliances India": 31358400,
  "Vimal Electricals": 29916000,
  "Indus Medical Devices": 28846800,
  "Prakash Home Products": 27564500,
  "Orbit Toys Pvt Ltd": 24886200,
  "Sai Krupa Traders": 19256000,
} as const;

const VERIFIED_ASHOKA_INVOICE = {
  invoiceId: "SGP/2512/0001",
  voucherId: "SGP/2512/0001",
  customerId: "cust-ashoka-auto",
  customerName: "Ashoka Auto Components Pvt Ltd",
  issuedOn: "2025-12-06",
  netSalesPaise: 39585650,
  taxPaise: 7125418, // Output CGST 9% (3562709) + Output SGST 9% (3562709)
  grossPaise: 46711067,
  paidPaise: 46711067,
  outstandingPaise: 0,
  status: "paid" as const,
  settledOn: "2026-01-14",
  settlementDays: 39,
  ageDaysAtCutoff: 359,
  allocations: [
    {
      receiptId: "RC-0001",
      voucherId: "RC-0001",
      invoiceId: "SGP/2512/0001",
      customerId: "cust-ashoka-auto",
      customerName: "Ashoka Auto Components Pvt Ltd",
      allocatedOn: "2026-01-14",
      amountPaise: 46711067,
    },
  ],
  warnings: [
    {
      code: "ONE_PAISA_ROUNDING" as const,
      severity: "warning" as const,
      affectedMetric: "invoice_tax_reconciliation",
      message:
        "Net sales plus recorded CGST/SGST postings exceed gross invoice by +1 paisa.",
      deltaPaise: 1,
      containsRestrictedIdentifiers: true,
      requiredCategory: "invoice_evidence" as const,
      sourceRefs: [
        {
          sourceType: "invoice" as const,
          sourceId: "SGP/2512/0001",
          voucherType: "Sales" as const,
          date: "2025-12-06",
          amountPaise: 46711067,
          requiredCategory: "invoice_evidence" as const,
        },
      ],
    },
  ],
};

const VERIFIED_SUNRISE_UNPAID_INVOICE = {
  invoiceId: "SGP/2608/0186",
  voucherId: "SGP/2608/0186",
  customerId: "cust-sunrise-agro",
  customerName: "Sunrise Agro Equipment",
  issuedOn: "2026-08-07",
  netSalesPaise: 22084400,
  taxPaise: 3975192, // Output CGST 9% (1987596) + Output SGST 9% (1987596)
  grossPaise: 26059592,
  paidPaise: 0,
  outstandingPaise: 26059592,
  status: "unpaid" as const,
  settledOn: null,
  settlementDays: null,
  ageDaysAtCutoff: 115,
  allocations: [],
};

describe("M1.2 Financial Primitives & Value State Distinctions", () => {
  it("accepts integer paise (including negative postings and zero) and rejects floats", () => {
    expect(SignedPaiseSchema.parse(0)).toBe(0);
    expect(SignedPaiseSchema.parse(46711067)).toBe(46711067);
    expect(SignedPaiseSchema.parse(-135543316)).toBe(-135543316);

    expect(SignedPaiseSchema.safeParse(467110.67).success).toBe(false);
    expect(SignedPaiseSchema.safeParse(Number.NaN).success).toBe(false);
    expect(SignedPaiseSchema.safeParse(Number.POSITIVE_INFINITY).success).toBe(
      false,
    );
    expect(NonNegativePaiseSchema.safeParse(-1).success).toBe(false);
  });

  it("validates strict ISO calendar dates and YYYY-MM month keys", () => {
    expect(IsoDateSchema.parse("2025-12-06")).toBe("2025-12-06");
    expect(IsoDateSchema.parse("2024-02-29")).toBe("2024-02-29");

    expect(IsoDateSchema.safeParse("2026-02-29").success).toBe(false);
    expect(IsoDateSchema.safeParse("2026-02-30").success).toBe(false);
    expect(IsoDateSchema.safeParse("06-12-2025").success).toBe(false);
    expect(IsoDateSchema.safeParse("2025-12-06T00:00:00Z").success).toBe(false);

    expect(MonthKeySchema.parse("2025-12")).toBe("2025-12");
    expect(MonthKeySchema.parse("2026-11")).toBe("2026-11");
    expect(MonthKeySchema.safeParse("2026-00").success).toBe(false);
    expect(MonthKeySchema.safeParse("2026-13").success).toBe(false);
    expect(MonthKeySchema.safeParse("2026-6").success).toBe(false);
  });

  it("validates reporting period ordering and fixed cutoff bounds", () => {
    const valid = ReportingPeriodSchema.parse(VERIFIED_REPORTING_PERIOD);
    expect(valid.cutoffDate).toBe("2026-11-30");

    expect(
      ReportingPeriodSchema.safeParse({
        startDate: "2026-11-30",
        endDate: "2025-12-01",
        cutoffDate: "2026-11-30",
      }).success,
    ).toBe(false);

    expect(
      ReportingPeriodSchema.safeParse({
        startDate: "2025-12-01",
        endDate: "2026-11-30",
        cutoffDate: "2026-11-30",
        lastTransactionDate: "2026-12-01",
      }).success,
    ).toBe(false);
  });

  it("validates basis points and loan scenario bounds", () => {
    expect(BasisPointsSchema.parse(1200)).toBe(1200);
    expect(BasisPointsSchema.safeParse(12.5).success).toBe(false);

    expect(
      LoanScenarioInputSchema.parse({
        principalPaise: 450000000,
        annualRateBps: 1200,
        termMonths: 60,
      }),
    ).toEqual({
      principalPaise: 450000000,
      annualRateBps: 1200,
      termMonths: 60,
    });

    expect(
      LoanScenarioInputSchema.safeParse({
        principalPaise: 450000000,
        annualRateBps: 0,
        termMonths: 60,
      }).success,
    ).toBe(true);

    expect(
      LoanScenarioInputSchema.safeParse({
        principalPaise: 450000000,
        annualRateBps: 4500,
        termMonths: 60,
      }).success,
    ).toBe(false);
    expect(
      LoanScenarioInputSchema.safeParse({
        principalPaise: 450000000,
        annualRateBps: 1200,
        termMonths: 6,
      }).success,
    ).toBe(false);
  });

  it("preserves exact source identifiers including slashes", () => {
    expect(IdentifierSchema.parse("SGP/2512/0001")).toBe("SGP/2512/0001");
    expect(IdentifierSchema.parse("RC-0001")).toBe("RC-0001");
    expect(IdentifierSchema.safeParse("").success).toBe(false);
    expect(IdentifierSchema.safeParse(" SGP/2512/0001 ").success).toBe(false);
  });

  it("keeps zero, missing, withheld, and invalid values strictly distinct", () => {
    const zeroVal = DisclosableSignedPaiseSchema.parse(presentValue(0));
    const missingVal = DisclosableSignedPaiseSchema.parse(
      missingValue("No contractual due date in Tally XML"),
    );
    const withheldVal = DisclosableSignedPaiseSchema.parse(
      withheldValue("customer_detail", "Owner has not shared buyer names"),
    );
    const invalidVal = DisclosableSignedPaiseSchema.parse(
      invalidValue("VOUCHER_IMBALANCE", "Unreconciled multi-rupee discrepancy"),
    );

    expect(isPresentValue(zeroVal)).toBe(true);
    expect(isZeroPaiseValue(zeroVal)).toBe(true);
    expect(isPresentValue(missingVal)).toBe(false);
    expect(isZeroPaiseValue(missingVal)).toBe(false);
    expect(missingVal.status).toBe("missing");
    expect(withheldVal.status).toBe("withheld");
    expect(invalidVal.status).toBe("invalid");
  });
});

describe("M1.2 XML-Verified Invoices, Allocations & Tax Reconciliation", () => {
  it("parses the exact WORK-SPLIT §4 first-handoff JSON example unchanged", () => {
    const workSplitSample = {
      invoiceId: "SGP/2512/0001",
      issuedOn: "2025-12-06",
      grossPaise: 46711067,
      receiptId: "RC-0001",
      paidOn: "2026-01-14",
      paidPaise: 46711067,
      outstandingPaise: 0,
    };

    expect(InvoiceSettlementSummarySchema.parse(workSplitSample)).toEqual(
      workSplitSample,
    );
  });

  it("rejects mismatched invoice arithmetic or paid date before issue date", () => {
    expect(
      InvoiceSettlementSummarySchema.safeParse({
        invoiceId: "SGP/2512/0001",
        issuedOn: "2025-12-06",
        grossPaise: 46711067,
        receiptId: "RC-0001",
        paidOn: "2026-01-14",
        paidPaise: 46711000,
        outstandingPaise: 0,
      }).success,
    ).toBe(false);

    expect(
      InvoiceSettlementSummarySchema.safeParse({
        invoiceId: "SGP/2512/0001",
        issuedOn: "2025-12-06",
        grossPaise: 46711067,
        receiptId: "RC-0001",
        paidOn: "2025-12-01",
        paidPaise: 46711067,
        outstandingPaise: 0,
      }).success,
    ).toBe(false);
  });

  it("validates XML-verified SGP/2512/0001 (+1 paisa tax discrepancy) and unpaid SGP/2608/0186", () => {
    const ashoka = InvoiceRecordSchema.parse(VERIFIED_ASHOKA_INVOICE);
    expect(ashoka.customerName).toBe("Ashoka Auto Components Pvt Ltd");
    expect(ashoka.netSalesPaise).toBe(39585650);
    expect(ashoka.taxPaise).toBe(7125418);
    expect(ashoka.grossPaise).toBe(46711067);
    expect(ashoka.netSalesPaise + ashoka.taxPaise - ashoka.grossPaise).toBe(1);
    expect(ashoka.warnings[0]?.deltaPaise).toBe(1);
    expect(ashoka.settlementDays).toBe(39);
    expect(ashoka.dueDate.status).toBe("missing");

    const sunriseOpen = InvoiceRecordSchema.parse(
      VERIFIED_SUNRISE_UNPAID_INVOICE,
    );
    expect(sunriseOpen.customerName).toBe("Sunrise Agro Equipment");
    expect(sunriseOpen.grossPaise).toBe(26059592);
    expect(sunriseOpen.paidPaise).toBe(0);
    expect(sunriseOpen.outstandingPaise).toBe(26059592);
    expect(sunriseOpen.allocations).toHaveLength(0);
  });

  it("validates multi-receipt partial and paid settlements using synthetic identifiers", () => {
    const syntheticPartial = InvoiceRecordSchema.parse({
      invoiceId: "SYNTH/2608/9001",
      customerId: "cust-synth-buyer",
      customerName: "Synthetic Polymers Buyer (Test Fixture)",
      issuedOn: "2026-08-10",
      netSalesPaise: 30000000,
      taxPaise: 5400000,
      grossPaise: 35400000,
      paidPaise: 15400000,
      outstandingPaise: 20000000,
      status: "partial",
      settledOn: null,
      settlementDays: null,
      ageDaysAtCutoff: 112,
      allocations: [
        {
          receiptId: "SYNTH-RC-9001",
          invoiceId: "SYNTH/2608/9001",
          customerId: "cust-synth-buyer",
          customerName: "Synthetic Polymers Buyer (Test Fixture)",
          allocatedOn: "2026-09-01",
          amountPaise: 10000000,
        },
        {
          receiptId: "SYNTH-RC-9002",
          invoiceId: "SYNTH/2608/9001",
          customerId: "cust-synth-buyer",
          customerName: "Synthetic Polymers Buyer (Test Fixture)",
          allocatedOn: "2026-09-19",
          amountPaise: 5400000,
        },
      ],
    });
    expect(syntheticPartial.outstandingPaise).toBe(20000000);

    // Multi-receipt full settlement must use the final allocation date and exact calendar days
    const syntheticMultiPaid = InvoiceRecordSchema.parse({
      invoiceId: "SYNTH/2608/9002",
      customerId: "cust-synth-buyer",
      customerName: "Synthetic Polymers Buyer (Test Fixture)",
      issuedOn: "2026-08-10",
      netSalesPaise: 10000000,
      taxPaise: 1800000,
      grossPaise: 11800000,
      paidPaise: 11800000,
      outstandingPaise: 0,
      status: "paid",
      settledOn: "2026-09-19",
      settlementDays: 40,
      ageDaysAtCutoff: 112,
      allocations: [
        {
          receiptId: "SYNTH-RC-9003",
          invoiceId: "SYNTH/2608/9002",
          allocatedOn: "2026-08-25",
          amountPaise: 5000000,
        },
        {
          receiptId: "SYNTH-RC-9004",
          invoiceId: "SYNTH/2608/9002",
          allocatedOn: "2026-09-19",
          amountPaise: 6800000,
        },
      ],
    });
    expect(syntheticMultiPaid.settlementDays).toBe(40);
  });

  it("enforces allocation customer/invoice matching, settlement date/days, and tax warning direction", () => {
    // Mismatched allocation customerName
    expect(
      InvoiceRecordSchema.safeParse({
        ...VERIFIED_ASHOKA_INVOICE,
        allocations: [
          {
            ...VERIFIED_ASHOKA_INVOICE.allocations[0]!,
            customerName: "Sunrise Agro Equipment",
          },
        ],
      }).success,
    ).toBe(false);

    // Mismatched allocation customerId
    expect(
      InvoiceRecordSchema.safeParse({
        ...VERIFIED_ASHOKA_INVOICE,
        allocations: [
          {
            ...VERIFIED_ASHOKA_INVOICE.allocations[0]!,
            customerId: "cust-sunrise-agro",
          },
        ],
      }).success,
    ).toBe(false);

    // Mismatched allocation invoiceId
    expect(
      InvoiceRecordSchema.safeParse({
        ...VERIFIED_ASHOKA_INVOICE,
        allocations: [
          {
            ...VERIFIED_ASHOKA_INVOICE.allocations[0]!,
            invoiceId: "SGP/2608/0186",
          },
        ],
      }).success,
    ).toBe(false);

    // Missing 1-paisa warning when net + tax differs from gross by +1 paisa
    expect(
      InvoiceRecordSchema.safeParse({
        ...VERIFIED_ASHOKA_INVOICE,
        warnings: [],
      }).success,
    ).toBe(false);

    // Wrong sign (-1 instead of +1) on ONE_PAISA_ROUNDING warning
    expect(
      InvoiceRecordSchema.safeParse({
        ...VERIFIED_ASHOKA_INVOICE,
        warnings: [
          {
            ...VERIFIED_ASHOKA_INVOICE.warnings[0]!,
            deltaPaise: -1,
          },
        ],
      }).success,
    ).toBe(false);

    // -1 paisa discrepancy succeeds when warning deltaPaise === -1
    expect(
      InvoiceRecordSchema.safeParse({
        ...VERIFIED_SUNRISE_UNPAID_INVOICE,
        invoiceId: "SYNTH/2608/9003",
        taxPaise: 3975191,
        warnings: [
          {
            code: "ONE_PAISA_ROUNDING",
            severity: "warning",
            affectedMetric: "invoice_tax_reconciliation",
            message: "Recorded tax is 1 paisa below gross reconciliation.",
            deltaPaise: -1,
          },
        ],
      }).success,
    ).toBe(true);

    // Spurious ONE_PAISA_ROUNDING warning on an exact 0-delta invoice must fail
    expect(
      InvoiceRecordSchema.safeParse({
        ...VERIFIED_SUNRISE_UNPAID_INVOICE,
        warnings: [
          {
            code: "ONE_PAISA_ROUNDING",
            severity: "warning",
            affectedMetric: "invoice_tax_reconciliation",
            message: "False rounding warning",
            deltaPaise: 1,
          },
        ],
      }).success,
    ).toBe(false);

    // Larger (>1 paisa) tax discrepancy rejected unless explicitly flagged unreliable with error warning
    expect(
      InvoiceRecordSchema.safeParse({
        ...VERIFIED_SUNRISE_UNPAID_INVOICE,
        invoiceId: "SYNTH/2608/9004",
        taxPaise: 3975000, // -192 paise discrepancy
      }).success,
    ).toBe(false);

    expect(
      InvoiceRecordSchema.safeParse({
        ...VERIFIED_SUNRISE_UNPAID_INVOICE,
        invoiceId: "SYNTH/2608/9004",
        taxPaise: 3975000,
        reliability: "unreliable",
        warnings: [
          {
            code: "VOUCHER_IMBALANCE",
            severity: "error",
            affectedMetric: "invoice_tax_reconciliation",
            message: "Unreconciled -192 paise tax gap suppressed.",
            deltaPaise: -192,
          },
        ],
      }).success,
    ).toBe(true);

    // Wrong settledOn (not matching final allocation) and wrong settlementDays
    expect(
      InvoiceRecordSchema.safeParse({
        ...VERIFIED_ASHOKA_INVOICE,
        settledOn: "2026-01-15",
        settlementDays: 40,
      }).success,
    ).toBe(false);

    expect(
      InvoiceRecordSchema.safeParse({
        ...VERIFIED_ASHOKA_INVOICE,
        settlementDays: 38,
      }).success,
    ).toBe(false);
  });

  it("enforces signed XML voucher postings, +1 paisa imbalance on SGP/2512/0001, and >1 paisa rejection", () => {
    const rc0001Voucher = VoucherRecordSchema.parse({
      voucherId: "RC-0001",
      voucherNumber: "RC-0001",
      voucherType: "Receipt",
      date: "2026-01-14",
      partyLedgerName: "Ashoka Auto Components Pvt Ltd",
      postings: [
        {
          ledgerName: "Union Commerce Bank - CA 4417",
          amountPaise: -46711067,
        },
        {
          ledgerName: "Ashoka Auto Components Pvt Ltd",
          amountPaise: 46711067,
          billAllocations: [
            {
              billRef: "SGP/2512/0001",
              billType: "Agst Ref",
              amountPaise: 46711067,
            },
          ],
        },
      ],
    });
    expect(rc0001Voucher.imbalancePaise).toBe(0);

    const sgp0001Postings = [
      {
        ledgerName: "Ashoka Auto Components Pvt Ltd",
        amountPaise: -46711067,
        source: "voucher_ledger" as const,
        billAllocations: [
          {
            billRef: "SGP/2512/0001",
            billType: "New Ref" as const,
            amountPaise: -46711067,
          },
        ],
      },
      {
        ledgerName: "Sales - Moulded Parts",
        amountPaise: 39585650,
        source: "inventory_allocation" as const,
      },
      {
        ledgerName: "Output CGST 9%",
        amountPaise: 3562709,
        source: "voucher_ledger" as const,
      },
      {
        ledgerName: "Output SGST 9%",
        amountPaise: 3562709,
        source: "voucher_ledger" as const,
      },
    ];

    // Unacknowledged +1 paisa posting sum fails when imbalancePaise defaults to 0
    expect(
      VoucherRecordSchema.safeParse({
        voucherId: "SGP/2512/0001",
        voucherNumber: "SGP/2512/0001",
        voucherType: "Sales",
        date: "2025-12-06",
        partyLedgerName: "Ashoka Auto Components Pvt Ltd",
        postings: sgp0001Postings,
      }).success,
    ).toBe(false);

    // Explicit +1 paisa imbalance succeeds
    const sgp0001Voucher = VoucherRecordSchema.parse({
      voucherId: "SGP/2512/0001",
      voucherNumber: "SGP/2512/0001",
      voucherType: "Sales",
      date: "2025-12-06",
      partyLedgerName: "Ashoka Auto Components Pvt Ltd",
      imbalancePaise: 1,
      postings: sgp0001Postings,
    });
    expect(sgp0001Voucher.imbalancePaise).toBe(1);

    // >1 paisa voucher imbalance fails unless marked reliability: "unreliable"
    expect(
      VoucherRecordSchema.safeParse({
        voucherId: "SYNTH-VCH-BAD",
        voucherType: "Sales",
        date: "2026-02-10",
        imbalancePaise: 25,
        postings: [
          { ledgerName: "Ashoka Auto Components Pvt Ltd", amountPaise: -1000 },
          { ledgerName: "Sales - Moulded Parts", amountPaise: 1025 },
        ],
      }).success,
    ).toBe(false);
  });
});

describe("M1.2 Monthly Metrics, Reporting Window & Snapshot Integrity", () => {
  it("validates XML-verified May 2026 sales (22 invoices), Jan/Nov cash flows, and debt separation", () => {
    const maySales = MonthlySalesRecordSchema.parse({
      month: "2026-05",
      netSalesPaise: 532764000,
      invoiceCount: 22,
      customerSalesPaise: MAY_2026_BUYER_SALES_PAISE,
    });
    expect(maySales.invoiceCount).toBe(22);
    expect(maySales.netSalesPaise).toBe(532764000);

    // January 2026 actual monthly cash with 20 Jan daily low
    const janCash = MonthlyCashFlowRecordSchema.parse({
      month: "2026-01",
      openingCashPaise: 108943220,
      receiptsPaise: 440480607,
      paymentsPaise: 540849645,
      closingCashPaise: 8574182,
      lowestDailyCashPaise: -135543316,
      lowestDailyCashDate: "2026-01-20",
    });
    expect(janCash.closingCashPaise).toBe(8574182);

    // November 2026 actual monthly cash (not annual totals)
    const novCash = MonthlyCashFlowRecordSchema.parse({
      month: "2026-11",
      openingCashPaise: 789132754,
      receiptsPaise: 497499210,
      paymentsPaise: 612762529,
      closingCashPaise: 673869435,
    });
    expect(novCash.closingCashPaise).toBe(673869435);

    // Rejects a daily low date belonging to a different month
    expect(
      MonthlyCashFlowRecordSchema.safeParse({
        ...novCash,
        lowestDailyCashPaise: -135543316,
        lowestDailyCashDate: "2026-01-20",
      }).success,
    ).toBe(false);

    const debt = DebtSummarySchema.parse({
      openingPrincipalPaise: 280000000,
      principalPaidPaise: 132000000,
      closingPrincipalPaise: 148000000,
      interestPaidPaise: 25242600,
      supplierPayablesPaise: 351202928,
    });
    expect(debt.closingPrincipalPaise).toBe(148000000);
  });

  it("keeps M1CheckpointSnapshotSchema usable for partial importer output while enforcing window & duplicate checks", () => {
    const sha = "a".repeat(64);
    const validCheckpoint = {
      schemaVersion: SNAPSHOT_SCHEMA_VERSION,
      caseId: "shree-ganesh-polymers",
      businessName: "Shree Ganesh Polymers",
      source: {
        fileName: "shree_ganesh_polymers_tally.xml",
        sha256: sha,
      },
      reportingPeriod: VERIFIED_REPORTING_PERIOD,
      sampleMatchedInvoice: {
        invoiceId: "SGP/2512/0001",
        issuedOn: "2025-12-06",
        grossPaise: 46711067,
        receiptId: "RC-0001",
        paidOn: "2026-01-14",
        paidPaise: 46711067,
        outstandingPaise: 0,
      },
      monthlySales: [
        {
          month: "2026-05",
          netSalesPaise: 532764000,
          invoiceCount: 22,
        },
      ],
    };

    expect(M1CheckpointSnapshotSchema.parse(validCheckpoint).schemaVersion).toBe(
      "1.0.0",
    );

    // Duplicate monthly record rejected
    expect(
      M1CheckpointSnapshotSchema.safeParse({
        ...validCheckpoint,
        monthlySales: [
          ...validCheckpoint.monthlySales,
          { month: "2026-05", netSalesPaise: 532764000, invoiceCount: 22 },
        ],
      }).success,
    ).toBe(false);

    // Out-of-window month rejected
    expect(
      M1CheckpointSnapshotSchema.safeParse({
        ...validCheckpoint,
        monthlySales: [
          { month: "2026-12", netSalesPaise: 100000, invoiceCount: 1 },
        ],
      }).success,
    ).toBe(false);

    // Allocation/paidOn after reporting cutoff / lastTransactionDate rejected
    expect(
      M1CheckpointSnapshotSchema.safeParse({
        ...validCheckpoint,
        sampleMatchedInvoice: {
          ...validCheckpoint.sampleMatchedInvoice,
          paidOn: "2026-12-10",
        },
      }).success,
    ).toBe(false);

    // Checkpoint with matching detailed invoice passes when receiptId and paidOn agree
    expect(
      M1CheckpointSnapshotSchema.safeParse({
        ...validCheckpoint,
        invoices: [VERIFIED_ASHOKA_INVOICE],
      }).success,
    ).toBe(true);

    // R2 regression: Checkpoint receiptId contradicts the detailed invoice
    expect(
      M1CheckpointSnapshotSchema.safeParse({
        ...validCheckpoint,
        sampleMatchedInvoice: {
          ...validCheckpoint.sampleMatchedInvoice,
          receiptId: "SYNTH-RC-WRONG",
        },
        invoices: [VERIFIED_ASHOKA_INVOICE],
      }).success,
    ).toBe(false);

    // R2 regression: Checkpoint paidOn contradicts the detailed invoice
    expect(
      M1CheckpointSnapshotSchema.safeParse({
        ...validCheckpoint,
        sampleMatchedInvoice: {
          ...validCheckpoint.sampleMatchedInvoice,
          paidOn: "2026-01-15",
        },
        invoices: [VERIFIED_ASHOKA_INVOICE],
      }).success,
    ).toBe(false);
  });

  it("enforces recordCounts parity, non-empty collections, and cross-collection consistency on CaseSnapshotSchema", () => {
    const PaiseMetricSchema = createMetricEnvelopeSchema(NonNegativePaiseSchema);
    expect(
      PaiseMetricSchema.parse({
        metricId: "total_open_receivables",
        unit: "paise",
        period: { kind: "as_of", date: "2026-11-30" },
        value: presentValue(1057747339),
        method: "Gross customer sales bills less matched receipt allocations",
        evidence: [
          {
            sourceType: "invoice",
            sourceId: "SGP/2608/0186",
            amountPaise: 26059592,
            requiredCategory: "invoice_evidence",
          },
        ],
      }).value.status,
    ).toBe("present");

    const sha = "b".repeat(64);
    const consistentSnapshot = {
      schemaVersion: SNAPSHOT_SCHEMA_VERSION,
      caseId: "synthetic-coherent-case",
      businessName: "Synthetic Coherent Manufacturing Fixture",
      source: {
        fileName: "synthetic_fixture.xml",
        sha256: sha,
      },
      reportingPeriod: VERIFIED_REPORTING_PERIOD,
      recordCounts: {
        ledgers: 5,
        stockItems: 1,
        vouchers: 3,
        salesVouchers: 2,
        purchaseVouchers: 0,
        receiptVouchers: 1,
        paymentVouchers: 0,
      },
      accounts: [
        {
          name: "Ashoka Auto Components Pvt Ltd",
          parentGroup: "Sundry Debtors",
          role: "customer" as const,
          openingBalancePaise: 0,
        },
        {
          name: "Sunrise Agro Equipment",
          parentGroup: "Sundry Debtors",
          role: "customer" as const,
          openingBalancePaise: 0,
        },
        {
          name: "Union Commerce Bank - CA 4417",
          parentGroup: "Bank Accounts",
          role: "bank" as const,
          openingBalancePaise: 249800000,
        },
        {
          name: "Sales - Moulded Parts",
          parentGroup: "Sales Accounts",
          role: "sales" as const,
          openingBalancePaise: 0,
        },
        {
          name: "Output CGST 9%",
          parentGroup: "Duties & Taxes",
          role: "tax" as const,
          openingBalancePaise: 0,
        },
      ],
      stockItems: [{ name: "Door trim clip (PP)", unit: "Nos" }],
      vouchers: [
        {
          voucherId: "SGP/2512/0001",
          voucherNumber: "SGP/2512/0001",
          voucherType: "Sales" as const,
          date: "2025-12-06",
          partyLedgerName: "Ashoka Auto Components Pvt Ltd",
          imbalancePaise: 1,
          postings: [
            {
              ledgerName: "Ashoka Auto Components Pvt Ltd",
              amountPaise: -46711067,
            },
            {
              ledgerName: "Sales - Moulded Parts",
              amountPaise: 39585650,
            },
            {
              ledgerName: "Output CGST 9%",
              amountPaise: 7125418,
            },
          ],
        },
        {
          voucherId: "RC-0001",
          voucherNumber: "RC-0001",
          voucherType: "Receipt" as const,
          date: "2026-01-14",
          partyLedgerName: "Ashoka Auto Components Pvt Ltd",
          postings: [
            {
              ledgerName: "Union Commerce Bank - CA 4417",
              amountPaise: -46711067,
            },
            {
              ledgerName: "Ashoka Auto Components Pvt Ltd",
              amountPaise: 46711067,
              billAllocations: [
                {
                  billRef: "SGP/2512/0001",
                  billType: "Agst Ref" as const,
                  amountPaise: 46711067,
                },
              ],
            },
          ],
        },
        {
          voucherId: "SGP/2608/0186",
          voucherNumber: "SGP/2608/0186",
          voucherType: "Sales" as const,
          date: "2026-08-07",
          partyLedgerName: "Sunrise Agro Equipment",
          postings: [
            {
              ledgerName: "Sunrise Agro Equipment",
              amountPaise: -26059592,
            },
            {
              ledgerName: "Sales - Moulded Parts",
              amountPaise: 22084400,
            },
            {
              ledgerName: "Output CGST 9%",
              amountPaise: 3975192,
            },
          ],
        },
      ],
      customers: [
        CustomerSummarySchema.parse({
          customerId: "cust-ashoka-auto",
          customerName: "Ashoka Auto Components Pvt Ltd",
          netSalesPaise: 39585650,
          grossBilledPaise: 46711067,
          receivedPaise: 46711067,
          outstandingPaise: 0,
          olderThan60DaysPaise: 0,
          openInvoiceCount: 0,
          oldestOpenAgeDays: null,
          oldestOpenIssuedOn: null,
          medianSettlementDays: 39,
        }),
        CustomerSummarySchema.parse({
          customerId: "cust-sunrise-agro",
          customerName: "Sunrise Agro Equipment",
          netSalesPaise: 22084400,
          grossBilledPaise: 26059592,
          receivedPaise: 0,
          outstandingPaise: 26059592,
          olderThan60DaysPaise: 26059592,
          openInvoiceCount: 1,
          oldestOpenAgeDays: 115,
          oldestOpenIssuedOn: "2026-08-07",
          medianSettlementDays: null,
        }),
      ],
      invoices: [VERIFIED_ASHOKA_INVOICE, VERIFIED_SUNRISE_UNPAID_INVOICE],
      monthlySales: [
        {
          month: "2025-12",
          netSalesPaise: 39585650,
          invoiceCount: 1,
        },
        {
          month: "2026-08",
          netSalesPaise: 22084400,
          invoiceCount: 1,
        },
      ],
      monthlyCash: [
        {
          month: "2025-12",
          openingCashPaise: 249800000,
          receiptsPaise: 0,
          paymentsPaise: 0,
          closingCashPaise: 249800000,
        },
        {
          month: "2026-01",
          openingCashPaise: 249800000,
          receiptsPaise: 46711067,
          paymentsPaise: 0,
          closingCashPaise: 296511067,
        },
      ],
      debt: {
        openingPrincipalPaise: 280000000,
        principalPaidPaise: 132000000,
        closingPrincipalPaise: 148000000,
        interestPaidPaise: 25242600,
        supplierPayablesPaise: 351202928,
      },
      warnings: VERIFIED_ASHOKA_INVOICE.warnings,
    };

    expect(
      CaseSnapshotSchema.parse(consistentSnapshot).recordCounts.vouchers,
    ).toBe(3);

    // Empty invoices or vouchers collection must fail on complete snapshot
    expect(
      CaseSnapshotSchema.safeParse({
        ...consistentSnapshot,
        invoices: [],
      }).success,
    ).toBe(false);

    expect(
      CaseSnapshotSchema.safeParse({
        ...consistentSnapshot,
        vouchers: [],
      }).success,
    ).toBe(false);

    // Declared recordCounts contradicting actual collection length must fail
    expect(
      CaseSnapshotSchema.safeParse({
        ...consistentSnapshot,
        recordCounts: {
          ...consistentSnapshot.recordCounts,
          vouchers: 761,
        },
      }).success,
    ).toBe(false);

    // Monthly sales contradicting invoice records must fail
    expect(
      CaseSnapshotSchema.safeParse({
        ...consistentSnapshot,
        monthlySales: [
          { month: "2025-12", netSalesPaise: 39585650, invoiceCount: 2 },
          { month: "2026-08", netSalesPaise: 22084400, invoiceCount: 1 },
        ],
      }).success,
    ).toBe(false);

    // Broken adjacent-month cash continuity must fail
    expect(
      CaseSnapshotSchema.safeParse({
        ...consistentSnapshot,
        monthlyCash: [
          consistentSnapshot.monthlyCash[0]!,
          {
            ...consistentSnapshot.monthlyCash[1]!,
            openingCashPaise: 100000000,
            closingCashPaise: 146711067,
          },
        ],
      }).success,
    ).toBe(false);

    // Receipt voucher allocated to wrong customer's invoice must fail
    expect(
      CaseSnapshotSchema.safeParse({
        ...consistentSnapshot,
        vouchers: [
          consistentSnapshot.vouchers[0]!,
          {
            ...consistentSnapshot.vouchers[1]!,
            partyLedgerName: "Sunrise Agro Equipment",
          },
          consistentSnapshot.vouchers[2]!,
        ],
      }).success,
    ).toBe(false);

    // Transaction date after reportingPeriod.lastTransactionDate must fail
    expect(
      CaseSnapshotSchema.safeParse({
        ...consistentSnapshot,
        vouchers: [
          consistentSnapshot.vouchers[0]!,
          consistentSnapshot.vouchers[1]!,
          {
            ...consistentSnapshot.vouchers[2]!,
            date: "2026-11-30",
          },
        ],
      }).success,
    ).toBe(false);

    // R2 regression 1: Referenced receipt does not exist in snapshot vouchers
    expect(
      CaseSnapshotSchema.safeParse({
        ...consistentSnapshot,
        invoices: [
          {
            ...VERIFIED_ASHOKA_INVOICE,
            allocations: [
              {
                ...VERIFIED_ASHOKA_INVOICE.allocations[0]!,
                receiptId: "SYNTH-RC-NONEXISTENT",
                voucherId: undefined,
              },
            ],
          },
          VERIFIED_SUNRISE_UNPAID_INVOICE,
        ],
      }).success,
    ).toBe(false);

    // R2 regression 2: Explicit voucherId points to a Sales voucher while receiptId resolves to a valid Receipt
    expect(
      CaseSnapshotSchema.safeParse({
        ...consistentSnapshot,
        invoices: [
          {
            ...VERIFIED_ASHOKA_INVOICE,
            allocations: [
              {
                ...VERIFIED_ASHOKA_INVOICE.allocations[0]!,
                voucherId: "SGP/2512/0001",
                receiptId: "RC-0001",
              },
            ],
          },
          VERIFIED_SUNRISE_UNPAID_INVOICE,
        ],
      }).success,
    ).toBe(false);

    // R2 regression 3: Actual receipt and bill allocation contain only 1 paisa while invoice claims 46711067 paise received
    expect(
      CaseSnapshotSchema.safeParse({
        ...consistentSnapshot,
        vouchers: [
          consistentSnapshot.vouchers[0]!,
          {
            voucherId: "RC-0001",
            voucherNumber: "RC-0001",
            voucherType: "Receipt" as const,
            date: "2026-01-14",
            partyLedgerName: "Ashoka Auto Components Pvt Ltd",
            postings: [
              {
                ledgerName: "Union Commerce Bank - CA 4417",
                amountPaise: -1,
              },
              {
                ledgerName: "Ashoka Auto Components Pvt Ltd",
                amountPaise: 1,
                billAllocations: [
                  {
                    billRef: "SGP/2512/0001",
                    billType: "Agst Ref" as const,
                    amountPaise: 1,
                  },
                ],
              },
            ],
          },
          consistentSnapshot.vouchers[2]!,
        ],
      }).success,
    ).toBe(false);

    // Ambiguous receipt identifier mapping (two Receipt vouchers sharing voucherNumber) must fail
    expect(
      CaseSnapshotSchema.safeParse({
        ...consistentSnapshot,
        recordCounts: {
          ...consistentSnapshot.recordCounts,
          vouchers: 4,
          receiptVouchers: 2,
        },
        vouchers: [
          ...consistentSnapshot.vouchers,
          {
            voucherId: "SYNTH-VCH-RC-DUP",
            voucherNumber: "RC-0001",
            voucherType: "Receipt" as const,
            date: "2026-01-14",
            partyLedgerName: "Ashoka Auto Components Pvt Ltd",
            postings: [
              {
                ledgerName: "Union Commerce Bank - CA 4417",
                amountPaise: -100,
              },
              {
                ledgerName: "Ashoka Auto Components Pvt Ltd",
                amountPaise: 100,
              },
            ],
          },
        ],
      }).success,
    ).toBe(false);
  });

  it("accepts valid partial, multi-receipt, split-receipt, and unallocated receipt snapshots and rejects over-allocation or duplicate counting", () => {
    const sha = "c".repeat(64);

    // Two synthetic invoices for one buyer:
    // - SYNTH/2605/9101 (gross 35,400,000): settled across two receipts:
    //     SYNTH-RC-9101 (15,400,000 on 2026-05-15) + SYNTH-RC-9102 split (20,000,000 on 2026-05-25) => paid
    // - SYNTH/2605/9102 (gross 47,200,000): partially paid via SYNTH-RC-9102 split (18,000,000 on 2026-05-25),
    //     leaving 29,200,000 outstanding => partial
    // Meanwhile SYNTH-RC-9102 received 50,000,000 total:
    //     20,000,000 -> SYNTH/2605/9101
    //     18,000,000 -> SYNTH/2605/9102
    //     12,000,000 -> explicitly recorded in unallocatedReceipts
    const splitAndPartialSnapshot = {
      schemaVersion: SNAPSHOT_SCHEMA_VERSION,
      caseId: "synthetic-split-receipt-case",
      businessName: "Synthetic Split Receipt Fixture",
      source: {
        fileName: "synthetic_split_fixture.xml",
        sha256: sha,
      },
      reportingPeriod: VERIFIED_REPORTING_PERIOD,
      recordCounts: {
        ledgers: 4,
        stockItems: 0,
        vouchers: 4,
        salesVouchers: 2,
        purchaseVouchers: 0,
        receiptVouchers: 2,
        paymentVouchers: 0,
      },
      accounts: [
        {
          name: "Synthetic Buyer Co",
          parentGroup: "Sundry Debtors",
          role: "customer" as const,
          openingBalancePaise: 0,
        },
        {
          name: "Union Commerce Bank - CA 4417",
          parentGroup: "Bank Accounts",
          role: "bank" as const,
          openingBalancePaise: 100000000,
        },
        {
          name: "Sales - Moulded Parts",
          parentGroup: "Sales Accounts",
          role: "sales" as const,
          openingBalancePaise: 0,
        },
        {
          name: "Output CGST 9%",
          parentGroup: "Duties & Taxes",
          role: "tax" as const,
          openingBalancePaise: 0,
        },
      ],
      vouchers: [
        {
          voucherId: "SYNTH-VCH-SALE-1",
          voucherNumber: "SYNTH/2605/9101",
          voucherType: "Sales" as const,
          date: "2026-05-05",
          partyLedgerName: "Synthetic Buyer Co",
          postings: [
            { ledgerName: "Synthetic Buyer Co", amountPaise: -35400000 },
            { ledgerName: "Sales - Moulded Parts", amountPaise: 30000000 },
            { ledgerName: "Output CGST 9%", amountPaise: 5400000 },
          ],
        },
        {
          voucherId: "SYNTH-VCH-SALE-2",
          voucherNumber: "SYNTH/2605/9102",
          voucherType: "Sales" as const,
          date: "2026-05-10",
          partyLedgerName: "Synthetic Buyer Co",
          postings: [
            { ledgerName: "Synthetic Buyer Co", amountPaise: -47200000 },
            { ledgerName: "Sales - Moulded Parts", amountPaise: 40000000 },
            { ledgerName: "Output CGST 9%", amountPaise: 7200000 },
          ],
        },
        {
          voucherId: "SYNTH-VCH-RC-1",
          voucherNumber: "SYNTH-RC-9101",
          voucherType: "Receipt" as const,
          date: "2026-05-15",
          partyLedgerName: "Synthetic Buyer Co",
          postings: [
            {
              ledgerName: "Union Commerce Bank - CA 4417",
              amountPaise: -15400000,
            },
            {
              ledgerName: "Synthetic Buyer Co",
              amountPaise: 15400000,
              billAllocations: [
                {
                  billRef: "SYNTH/2605/9101",
                  billType: "Agst Ref" as const,
                  amountPaise: 15400000,
                },
              ],
            },
          ],
        },
        {
          voucherId: "SYNTH-VCH-RC-2",
          voucherNumber: "SYNTH-RC-9102",
          voucherType: "Receipt" as const,
          date: "2026-05-25",
          partyLedgerName: "Synthetic Buyer Co",
          postings: [
            {
              ledgerName: "Union Commerce Bank - CA 4417",
              amountPaise: -50000000,
            },
            {
              ledgerName: "Synthetic Buyer Co",
              amountPaise: 50000000,
              billAllocations: [
                {
                  billRef: "SYNTH/2605/9101",
                  billType: "Agst Ref" as const,
                  amountPaise: 20000000,
                },
                {
                  billRef: "SYNTH/2605/9102",
                  billType: "Agst Ref" as const,
                  amountPaise: 18000000,
                },
                {
                  billRef: "SYNTH-ON-ACCOUNT",
                  billType: "On Account" as const,
                  amountPaise: 12000000,
                },
              ],
            },
          ],
        },
      ],
      customers: [
        {
          customerId: "cust-synth-co",
          customerName: "Synthetic Buyer Co",
          netSalesPaise: 70000000,
          grossBilledPaise: 82600000,
          receivedPaise: 65400000,
          outstandingPaise: 29200000,
          olderThan60DaysPaise: 29200000,
          openInvoiceCount: 1,
          oldestOpenAgeDays: 204,
          oldestOpenIssuedOn: "2026-05-10",
          medianSettlementDays: 20,
        },
      ],
      invoices: [
        {
          invoiceId: "SYNTH/2605/9101",
          voucherId: "SYNTH-VCH-SALE-1",
          customerId: "cust-synth-co",
          customerName: "Synthetic Buyer Co",
          issuedOn: "2026-05-05",
          netSalesPaise: 30000000,
          taxPaise: 5400000,
          grossPaise: 35400000,
          paidPaise: 35400000,
          outstandingPaise: 0,
          status: "paid" as const,
          settledOn: "2026-05-25",
          settlementDays: 20,
          ageDaysAtCutoff: 209,
          allocations: [
            {
              receiptId: "SYNTH-RC-9101",
              voucherId: "SYNTH-VCH-RC-1",
              invoiceId: "SYNTH/2605/9101",
              allocatedOn: "2026-05-15",
              amountPaise: 15400000,
            },
            {
              receiptId: "SYNTH-RC-9102",
              voucherId: "SYNTH-VCH-RC-2",
              invoiceId: "SYNTH/2605/9101",
              allocatedOn: "2026-05-25",
              amountPaise: 20000000,
            },
          ],
        },
        {
          invoiceId: "SYNTH/2605/9102",
          voucherId: "SYNTH-VCH-SALE-2",
          customerId: "cust-synth-co",
          customerName: "Synthetic Buyer Co",
          issuedOn: "2026-05-10",
          netSalesPaise: 40000000,
          taxPaise: 7200000,
          grossPaise: 47200000,
          paidPaise: 18000000,
          outstandingPaise: 29200000,
          status: "partial" as const,
          settledOn: null,
          settlementDays: null,
          ageDaysAtCutoff: 204,
          allocations: [
            {
              receiptId: "SYNTH-RC-9102",
              voucherId: "SYNTH-VCH-RC-2",
              invoiceId: "SYNTH/2605/9102",
              allocatedOn: "2026-05-25",
              amountPaise: 18000000,
            },
          ],
        },
      ],
      unallocatedReceipts: [
        {
          receiptId: "SYNTH-RC-9102",
          voucherId: "SYNTH-VCH-RC-2",
          customerId: "cust-synth-co",
          customerName: "Synthetic Buyer Co",
          receivedOn: "2026-05-25",
          totalReceivedPaise: 50000000,
          unallocatedPaise: 12000000,
        },
      ],
      monthlySales: [
        {
          month: "2026-05",
          netSalesPaise: 70000000,
          invoiceCount: 2,
        },
      ],
      monthlyCash: [
        {
          month: "2026-05",
          openingCashPaise: 100000000,
          receiptsPaise: 65400000,
          paymentsPaise: 0,
          closingCashPaise: 165400000,
        },
      ],
      debt: {
        openingPrincipalPaise: 280000000,
        principalPaidPaise: 132000000,
        closingPrincipalPaise: 148000000,
        interestPaidPaise: 25242600,
        supplierPayablesPaise: 351202928,
      },
    };

    expect(
      CaseSnapshotSchema.parse(splitAndPartialSnapshot).unallocatedReceipts[0]
        ?.unallocatedPaise,
    ).toBe(12000000);

    // Over-allocating SYNTH-RC-9102 (e.g., claiming 20M unallocated on top of 38M allocated = 58M > 50M) must fail
    expect(
      CaseSnapshotSchema.safeParse({
        ...splitAndPartialSnapshot,
        unallocatedReceipts: [
          {
            ...splitAndPartialSnapshot.unallocatedReceipts[0]!,
            unallocatedPaise: 20000000,
          },
        ],
      }).success,
    ).toBe(false);

    // Duplicate allocation counting of the same receipt on the same invoice (via voucherNumber + voucherId) must fail
    expect(
      CaseSnapshotSchema.safeParse({
        ...splitAndPartialSnapshot,
        invoices: [
          splitAndPartialSnapshot.invoices[0]!,
          {
            ...splitAndPartialSnapshot.invoices[1]!,
            paidPaise: 36000000,
            outstandingPaise: 11200000,
            allocations: [
              {
                receiptId: "SYNTH-RC-9102",
                invoiceId: "SYNTH/2605/9102",
                allocatedOn: "2026-05-25",
                amountPaise: 18000000,
              },
              {
                receiptId: "SYNTH-VCH-RC-2",
                voucherId: "SYNTH-VCH-RC-2",
                invoiceId: "SYNTH/2605/9102",
                allocatedOn: "2026-05-25",
                amountPaise: 18000000,
              },
            ],
          },
        ],
      }).success,
    ).toBe(false);
  });
});
