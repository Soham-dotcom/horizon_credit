import {
  type ActorRole,
  type AgeBandAggregate,
  type AgeBandKey,
  type AuthorizedCaseSections,
  type AuthorizedCaseView,
  type CaseSnapshot,
  type DisclosureCategory,
  type EvidenceRef,
  type InvoiceRecord,
  type LoanApplication,
  type MonthlySalesRecord,
  type OwnerVisibleCreditDecision,
  presentValue,
  type ProjectedApplicationView,
  type ValidationWarning,
  type VisibleTimelineEvent,
  type VoucherType,
  type WarningCode,
  withheldValue,
} from "@/lib/contracts";
import { HorizonApiError } from "./errors";
import {
  DISCLOSURE_DEPENDENCY_MAP,
  getWithheldCategories,
  normalizeDisclosureCategories,
  planPermissionUpdate,
  resolveEffectiveLenderCategories,
} from "./permissions";
import {
  assertVerifiedViewer,
  assertViewerRole,
  type VerifiedViewerContext,
} from "./viewer";

function isCategoryEffective(
  effectiveSet: ReadonlySet<DisclosureCategory>,
  category: DisclosureCategory,
): boolean {
  if (!effectiveSet.has(category)) {
    return false;
  }
  return DISCLOSURE_DEPENDENCY_MAP[category].every((dep) =>
    effectiveSet.has(dep),
  );
}

// ---------------------------------------------------------------------------
// Explicit Allowlists for Controlled Warnings & Trusted Server Evidence
// ---------------------------------------------------------------------------

interface ControlledWarningTemplate {
  readonly affectedMetric: string;
  readonly message: string;
  readonly remedy?: string;
  readonly allowOnePaisaDelta?: boolean;
}

const CONTROLLED_WARNING_TEMPLATES: Readonly<
  Record<WarningCode, ControlledWarningTemplate>
> = Object.freeze({
  ONE_PAISA_ROUNDING: {
    affectedMetric: "invoice_tax_reconciliation",
    message:
      "A one-paisa rounding discrepancy exists in source records for authorised metrics.",
    remedy:
      "Retain original accounting values as a visible rounding notice without inserting synthetic balancing entries.",
    allowOnePaisaDelta: true,
  },
  VOUCHER_IMBALANCE: {
    affectedMetric: "voucher_reconciliation",
    message:
      "A posting imbalance exceeding one paisa was flagged in source records for authorised metrics.",
    remedy:
      "Verify source accounting records before relying on affected figures.",
  },
  UNMATCHED_RECEIPT: {
    affectedMetric: "unpaid_bills",
    message:
      "Unmatched receipt amounts exist in the supplied accounting export.",
    remedy: "Request settlement clarification from the applicant.",
  },
  OVERPAYMENT: {
    affectedMetric: "unpaid_bills",
    message:
      "Overallocated receipt entries were flagged in the supplied accounting export.",
    remedy:
      "Verify bill settlement allocations before relying on affected balances.",
  },
  DUPLICATE_REFERENCE: {
    affectedMetric: "voucher_reconciliation",
    message:
      "Duplicate voucher or bill references were detected in the supplied accounting export.",
    remedy: "Confirm reference numbering with the applicant.",
  },
  MISSING_DATE: {
    affectedMetric: "reporting_period",
    message: "One or more source records lacked a valid calendar date.",
  },
  INVALID_AMOUNT: {
    affectedMetric: "voucher_reconciliation",
    message:
      "One or more source records contained invalid monetary values and were flagged.",
  },
  MISSING_PAYMENT_TERMS: {
    affectedMetric: "unpaid_bills_ageing",
    message:
      "Contractual payment due dates are unavailable in the supplied accounting export; open ages reflect days since issue.",
    remedy:
      "Request customer credit terms separately before concluding contractual lateness.",
  },
  IDENTITY_MISMATCH: {
    affectedMetric: "applicant_identity",
    message:
      "The recorded capital account name differs from the applicant profile and requires verification.",
    remedy: "Verify legal entity and signatory records during underwriting.",
  },
  INCOMPLETE_OPENING_STATEMENT: {
    affectedMetric: "debt_and_cash_opening",
    message:
      "Opening ledger balances in the supplied export do not form a complete opening statement.",
    remedy:
      "Request audited financial statements or independent bank confirmation.",
  },
  OTHER: {
    affectedMetric: "data_quality_notice",
    message: "A data quality notice applies to authorised metrics.",
  },
});

/**
 * Explicit allowlist of canonical metric keys that may appear in `affectedMetric`
 * for lender/preview warnings, paired with their governing category (if any).
 */
const ALLOWED_AFFECTED_METRIC_CATEGORY: Readonly<
  Record<string, DisclosureCategory | "any">
> = Object.freeze({
  monthly_sales: "monthly_sales",
  monthly_sales_reconciliation: "monthly_sales",
  buyer_concentration: "buyer_concentration",
  unpaid_bills: "unpaid_bills",
  unpaid_bills_ageing: "unpaid_bills",
  customer_detail: "customer_detail",
  debt_and_cash: "debt_and_cash",
  debt_and_cash_opening: "debt_and_cash",
  invoice_evidence: "invoice_evidence",
  invoice_tax_reconciliation: "invoice_evidence",
  voucher_reconciliation: "any",
  reporting_period: "any",
  applicant_identity: "any",
  data_quality_notice: "any",
});

const ALLOWED_DERIVED_ID_PATTERNS: Readonly<
  Record<DisclosureCategory, readonly RegExp[]>
> = Object.freeze({
  monthly_sales: [
    /^monthly-sales-summary$/,
    /^monthly-sales:\d{4}-(0[1-9]|1[0-2])$/,
  ],
  buyer_concentration: [/^buyer-concentration-summary$/],
  unpaid_bills: [
    /^unpaid-bills-summary$/,
    /^unpaid-bills:(0_30|31_60|61_90|91_plus)$/,
  ],
  customer_detail: [/^customer-detail-summary$/],
  debt_and_cash: [
    /^debt-and-cash-summary$/,
    /^debt-summary$/,
    /^monthly-cash:\d{4}-(0[1-9]|1[0-2])$/,
    /^loan-replay-summary$/,
  ],
  invoice_evidence: [],
});

export interface TrustedEvidenceEntry {
  readonly canonicalRef: EvidenceRef;
  readonly requiredCategory: DisclosureCategory;
  readonly allowedAmounts?: ReadonlySet<number>;
  readonly allowedDate?: string;
  readonly allowedVoucherType?: VoucherType;
}

function evidenceCatalogKey(
  sourceType: EvidenceRef["sourceType"],
  sourceId: string,
): string {
  return `${sourceType}:${sourceId}`;
}

function classifyAgeBand(ageDays: number): AgeBandKey {
  if (ageDays <= 30) {
    return "0_30";
  }
  if (ageDays <= 60) {
    return "31_60";
  }
  if (ageDays <= 90) {
    return "61_90";
  }
  return "91_plus";
}

function computeClosingCashPaise(snapshot: CaseSnapshot): number {
  const sortedCash = [...snapshot.monthlyCash].sort((a, b) =>
    a.month.localeCompare(b.month),
  );
  return sortedCash.length > 0
    ? sortedCash[sortedCash.length - 1]!.closingCashPaise
    : 0;
}

/**
 * Builds the authoritative server-side evidence catalog directly from the
 * verified CaseSnapshot. Only entries in this catalog may be exposed or
 * accepted as lender decision supporting evidence.
 */
export function buildTrustedEvidenceCatalog(
  snapshot: CaseSnapshot,
): ReadonlyMap<string, TrustedEvidenceEntry> {
  const catalog = new Map<string, TrustedEvidenceEntry>();
  const cutoffDate = snapshot.reportingPeriod.cutoffDate;

  const register = (entry: TrustedEvidenceEntry) => {
    catalog.set(
      evidenceCatalogKey(
        entry.canonicalRef.sourceType,
        entry.canonicalRef.sourceId,
      ),
      entry,
    );
  };

  // 1. monthly_sales
  const annualNetSalesPaise = snapshot.monthlySales.reduce(
    (sum, m) => sum + m.netSalesPaise,
    0,
  );
  register({
    canonicalRef: {
      sourceType: "derived",
      sourceId: "monthly-sales-summary",
      date: cutoffDate,
      amountPaise: annualNetSalesPaise,
      requiredCategory: "monthly_sales",
    },
    requiredCategory: "monthly_sales",
    allowedAmounts: new Set([annualNetSalesPaise]),
    allowedDate: cutoffDate,
  });

  for (const m of snapshot.monthlySales) {
    register({
      canonicalRef: {
        sourceType: "derived",
        sourceId: `monthly-sales:${m.month}`,
        amountPaise: m.netSalesPaise,
        requiredCategory: "monthly_sales",
      },
      requiredCategory: "monthly_sales",
      allowedAmounts: new Set([m.netSalesPaise]),
    });
  }

  // 2. buyer_concentration (combined share only — no rupee amount)
  register({
    canonicalRef: {
      sourceType: "derived",
      sourceId: "buyer-concentration-summary",
      date: cutoffDate,
      requiredCategory: "buyer_concentration",
    },
    requiredCategory: "buyer_concentration",
    allowedDate: cutoffDate,
  });

  // 3. unpaid_bills (outstanding totals and ageing bands only)
  const unpaidSection = buildUnpaidBillsSection(snapshot);
  register({
    canonicalRef: {
      sourceType: "derived",
      sourceId: "unpaid-bills-summary",
      date: cutoffDate,
      amountPaise: unpaidSection.totalOutstandingPaise,
      requiredCategory: "unpaid_bills",
    },
    requiredCategory: "unpaid_bills",
    allowedAmounts: new Set([unpaidSection.totalOutstandingPaise]),
    allowedDate: cutoffDate,
  });

  for (const band of unpaidSection.ageBands) {
    register({
      canonicalRef: {
        sourceType: "derived",
        sourceId: `unpaid-bills:${band.band}`,
        date: cutoffDate,
        amountPaise: band.outstandingPaise,
        requiredCategory: "unpaid_bills",
      },
      requiredCategory: "unpaid_bills",
      allowedAmounts: new Set([band.outstandingPaise]),
      allowedDate: cutoffDate,
    });
  }

  // 4. customer_detail (strictly snapshot.customers — NEVER bank/supplier/capital ledgers)
  register({
    canonicalRef: {
      sourceType: "derived",
      sourceId: "customer-detail-summary",
      date: cutoffDate,
      requiredCategory: "customer_detail",
    },
    requiredCategory: "customer_detail",
    allowedDate: cutoffDate,
  });

  for (const cust of snapshot.customers) {
    const custAmounts = new Set([
      cust.outstandingPaise,
      cust.netSalesPaise,
      cust.olderThan60DaysPaise,
    ]);
    for (const sourceId of [cust.customerId, cust.customerName]) {
      register({
        canonicalRef: {
          sourceType: "ledger",
          sourceId,
          date: cutoffDate,
          amountPaise: cust.outstandingPaise,
          requiredCategory: "customer_detail",
        },
        requiredCategory: "customer_detail",
        allowedAmounts: custAmounts,
        allowedDate: cutoffDate,
      });
    }
  }

  // 5. debt_and_cash (aggregate totals and monthly cash only — NEVER raw bank/supplier IDs)
  const closingCashPaise = computeClosingCashPaise(snapshot);
  register({
    canonicalRef: {
      sourceType: "derived",
      sourceId: "debt-and-cash-summary",
      date: cutoffDate,
      amountPaise: closingCashPaise,
      requiredCategory: "debt_and_cash",
    },
    requiredCategory: "debt_and_cash",
    allowedAmounts: new Set([closingCashPaise]),
    allowedDate: cutoffDate,
  });

  register({
    canonicalRef: {
      sourceType: "derived",
      sourceId: "debt-summary",
      date: cutoffDate,
      amountPaise: snapshot.debt.closingPrincipalPaise,
      requiredCategory: "debt_and_cash",
    },
    requiredCategory: "debt_and_cash",
    allowedAmounts: new Set([
      snapshot.debt.closingPrincipalPaise,
      snapshot.debt.supplierPayablesPaise,
    ]),
    allowedDate: cutoffDate,
  });

  register({
    canonicalRef: {
      sourceType: "derived",
      sourceId: "loan-replay-summary",
      date: cutoffDate,
      requiredCategory: "debt_and_cash",
    },
    requiredCategory: "debt_and_cash",
    allowedDate: cutoffDate,
  });

  for (const mc of snapshot.monthlyCash) {
    register({
      canonicalRef: {
        sourceType: "derived",
        sourceId: `monthly-cash:${mc.month}`,
        amountPaise: mc.closingCashPaise,
        requiredCategory: "debt_and_cash",
      },
      requiredCategory: "debt_and_cash",
      allowedAmounts: new Set([mc.closingCashPaise]),
    });
  }

  // 6. invoice_evidence (requires BOTH customer_detail and invoice_evidence)
  const receiptAggregates = new Map<
    string,
    { date: string; amounts: Set<number>; totalAllocated: number }
  >();

  for (const inv of snapshot.invoices) {
    register({
      canonicalRef: {
        sourceType: "invoice",
        sourceId: inv.invoiceId,
        voucherType: "Sales",
        date: inv.issuedOn,
        amountPaise: inv.grossPaise,
        requiredCategory: "invoice_evidence",
      },
      requiredCategory: "invoice_evidence",
      allowedAmounts: new Set([inv.grossPaise, inv.outstandingPaise]),
      allowedDate: inv.issuedOn,
      allowedVoucherType: "Sales",
    });

    for (const alloc of inv.allocations) {
      const existing = receiptAggregates.get(alloc.receiptId);
      if (existing) {
        existing.amounts.add(alloc.amountPaise);
        existing.totalAllocated += alloc.amountPaise;
        existing.amounts.add(existing.totalAllocated);
      } else {
        receiptAggregates.set(alloc.receiptId, {
          date: alloc.allocatedOn,
          amounts: new Set([alloc.amountPaise]),
          totalAllocated: alloc.amountPaise,
        });
      }
    }
  }

  for (const [receiptId, agg] of receiptAggregates.entries()) {
    register({
      canonicalRef: {
        sourceType: "receipt",
        sourceId: receiptId,
        voucherType: "Receipt",
        date: agg.date,
        amountPaise: agg.totalAllocated,
        requiredCategory: "invoice_evidence",
      },
      requiredCategory: "invoice_evidence",
      allowedAmounts: agg.amounts,
      allowedDate: agg.date,
      allowedVoucherType: "Receipt",
    });
  }

  return catalog;
}

function canonicalizeAllowedRef(
  ref: EvidenceRef,
  entry: TrustedEvidenceEntry,
): EvidenceRef {
  // Never echo untrusted free-text `label` to lender or owner preview
  return {
    sourceType: entry.canonicalRef.sourceType,
    sourceId: entry.canonicalRef.sourceId,
    ...(entry.canonicalRef.voucherType !== undefined
      ? { voucherType: entry.canonicalRef.voucherType }
      : {}),
    ...(entry.canonicalRef.date !== undefined
      ? { date: entry.canonicalRef.date }
      : {}),
    ...(ref.amountPaise !== undefined
      ? { amountPaise: ref.amountPaise }
      : entry.canonicalRef.amountPaise !== undefined
        ? { amountPaise: entry.canonicalRef.amountPaise }
        : {}),
    requiredCategory: entry.requiredCategory,
  };
}

function matchesTrustedEntry(
  ref: EvidenceRef,
  entry: TrustedEvidenceEntry,
): boolean {
  if (
    ref.requiredCategory !== undefined &&
    ref.requiredCategory !== entry.requiredCategory
  ) {
    return false;
  }
  if (
    ref.voucherType !== undefined &&
    ref.voucherType !== entry.allowedVoucherType
  ) {
    return false;
  }
  if (ref.date !== undefined && ref.date !== entry.allowedDate) {
    return false;
  }
  if (ref.amountPaise !== undefined) {
    if (!entry.allowedAmounts || !entry.allowedAmounts.has(ref.amountPaise)) {
      return false;
    }
  }
  return true;
}

/**
 * Strictly validates lender-submitted decision supportingEvidence against
 * the server-built trusted evidence catalog and current effective scope.
 * Rejects nonexistent references, fabricated amounts/dates, raw vouchers/stock,
 * and unauthorised categories. Strips untrusted free-text labels.
 */
export function validateAuthorisedDecisionEvidence(
  refs: readonly EvidenceRef[],
  snapshot: CaseSnapshot,
  grantedCategories: readonly DisclosureCategory[],
): EvidenceRef[] {
  const effectiveSet = new Set<DisclosureCategory>(
    resolveEffectiveLenderCategories(grantedCategories),
  );
  const catalog = buildTrustedEvidenceCatalog(snapshot);
  const canonicalRefs: EvidenceRef[] = [];

  for (const ref of refs) {
    if (ref.sourceType === "voucher" || ref.sourceType === "stock_item") {
      throw new HorizonApiError(
        "CATEGORY_NOT_SHARED",
        `Evidence sourceType '${ref.sourceType}' is never permitted for lender decisions.`,
      );
    }

    const entry = catalog.get(evidenceCatalogKey(ref.sourceType, ref.sourceId));
    if (!entry) {
      throw new HorizonApiError(
        "VALIDATION_ERROR",
        `Supporting evidence reference (${ref.sourceType}:${ref.sourceId}) does not exist in verified server records.`,
      );
    }

    if (!isCategoryEffective(effectiveSet, entry.requiredCategory)) {
      throw new HorizonApiError(
        "CATEGORY_NOT_SHARED",
        `Supporting evidence reference (${ref.sourceType}:${ref.sourceId}) requires '${entry.requiredCategory}' disclosure.`,
        {
          details: {
            requiredCategory: entry.requiredCategory,
          },
        },
      );
    }

    if (!matchesTrustedEntry(ref, entry)) {
      throw new HorizonApiError(
        "VALIDATION_ERROR",
        `Supporting evidence reference (${ref.sourceType}:${ref.sourceId}) does not match verified server attributes.`,
      );
    }

    canonicalRefs.push(canonicalizeAllowedRef(ref, entry));
  }

  return canonicalRefs;
}

export interface FilterScopeOptions {
  readonly isOwnerFullView?: boolean;
  readonly snapshot?: CaseSnapshot;
  readonly catalog?: ReadonlyMap<string, TrustedEvidenceEntry>;
}

/**
 * Allowlist-driven EvidenceRef filter for lender and owner-preview views.
 * - Drops raw `voucher` and `stock_item` references unconditionally.
 * - Strips arbitrary free-text `label` fields unconditionally.
 * - When `snapshot` (or `catalog`) is supplied, verifies every reference
 *   exists and matches verified server values before returning a canonical ref.
 */
export function filterEvidenceRefsForScope(
  refs: readonly EvidenceRef[],
  grantedCategories: readonly DisclosureCategory[],
  options: FilterScopeOptions = {},
): EvidenceRef[] {
  if (options.isOwnerFullView) {
    return refs.map((ref) => ({ ...ref }));
  }

  const effectiveSet = new Set<DisclosureCategory>(
    resolveEffectiveLenderCategories(grantedCategories),
  );
  const catalog =
    options.catalog ??
    (options.snapshot ? buildTrustedEvidenceCatalog(options.snapshot) : null);

  const filtered: EvidenceRef[] = [];

  for (const ref of refs) {
    if (ref.sourceType === "voucher" || ref.sourceType === "stock_item") {
      continue;
    }

    if (catalog) {
      const entry = catalog.get(
        evidenceCatalogKey(ref.sourceType, ref.sourceId),
      );
      if (!entry) {
        continue;
      }
      if (!isCategoryEffective(effectiveSet, entry.requiredCategory)) {
        continue;
      }
      if (!matchesTrustedEntry(ref, entry)) {
        continue;
      }
      filtered.push(canonicalizeAllowedRef(ref, entry));
      continue;
    }

    // Fallback allowlist mode when called without snapshot context
    if (ref.sourceType === "derived") {
      if (
        !ref.requiredCategory ||
        !isCategoryEffective(effectiveSet, ref.requiredCategory)
      ) {
        continue;
      }
      const patterns = ALLOWED_DERIVED_ID_PATTERNS[ref.requiredCategory];
      if (!patterns.some((pattern) => pattern.test(ref.sourceId))) {
        continue;
      }
      const { label: _strippedLabel, ...safeDerived } = ref;
      void _strippedLabel;
      filtered.push({ ...safeDerived });
      continue;
    }

    if (ref.sourceType === "invoice" || ref.sourceType === "receipt") {
      if (!isCategoryEffective(effectiveSet, "invoice_evidence")) {
        continue;
      }
      const { label: _strippedLabel, ...safeBillRef } = ref;
      void _strippedLabel;
      filtered.push({
        ...safeBillRef,
        requiredCategory: "invoice_evidence",
      });
      continue;
    }

    // Fail closed for untrusted `ledger` refs when no snapshot catalog is provided
  }

  return filtered;
}

function inferWarningCategories(
  warning: ValidationWarning,
): DisclosureCategory[] {
  if (warning.requiredCategory !== undefined) {
    return [warning.requiredCategory];
  }

  const metricCategory =
    ALLOWED_AFFECTED_METRIC_CATEGORY[warning.affectedMetric];
  if (metricCategory && metricCategory !== "any") {
    return [metricCategory];
  }

  switch (warning.code) {
    case "MISSING_PAYMENT_TERMS":
    case "UNMATCHED_RECEIPT":
    case "OVERPAYMENT":
      return ["unpaid_bills"];
    case "ONE_PAISA_ROUNDING":
      return ["invoice_evidence"];
    case "INCOMPLETE_OPENING_STATEMENT":
      return ["debt_and_cash"];
    default:
      return [];
  }
}

function resolveAllowedAffectedMetric(
  rawMetric: string,
  template: ControlledWarningTemplate,
  effectiveSet: ReadonlySet<DisclosureCategory>,
): string {
  const allowedCategory = ALLOWED_AFFECTED_METRIC_CATEGORY[rawMetric];
  if (
    allowedCategory === "any" ||
    (allowedCategory !== undefined &&
      isCategoryEffective(effectiveSet, allowedCategory))
  ) {
    return rawMetric;
  }

  const templateCategory =
    ALLOWED_AFFECTED_METRIC_CATEGORY[template.affectedMetric];
  if (
    templateCategory === "any" ||
    (templateCategory !== undefined &&
      isCategoryEffective(effectiveSet, templateCategory))
  ) {
    return template.affectedMetric;
  }

  return "data_quality_notice";
}

/**
 * Allowlist-driven ValidationWarning filter for lender and owner-preview views.
 * NEVER echoes raw `message`, raw `remedy`, arbitrary `affectedMetric`, or
 * arbitrary `EvidenceRef.label` strings to lenders or previews.
 */
export function filterWarningsForScope(
  warnings: readonly ValidationWarning[],
  grantedCategories: readonly DisclosureCategory[],
  options: FilterScopeOptions = {},
): ValidationWarning[] {
  if (options.isOwnerFullView) {
    return warnings.map((warning) => ({
      ...warning,
      sourceRefs: warning.sourceRefs.map((ref) => ({ ...ref })),
    }));
  }

  const effective = resolveEffectiveLenderCategories(grantedCategories);
  if (effective.length === 0) {
    return [];
  }

  const effectiveSet = new Set<DisclosureCategory>(effective);
  const catalog =
    options.catalog ??
    (options.snapshot ? buildTrustedEvidenceCatalog(options.snapshot) : null);
  const result: ValidationWarning[] = [];

  for (const warning of warnings) {
    const requiredCategories = inferWarningCategories(warning);
    const matchingCategory = requiredCategories.find((cat) =>
      isCategoryEffective(effectiveSet, cat),
    );
    if (!matchingCategory) {
      continue;
    }

    const template = CONTROLLED_WARNING_TEMPLATES[warning.code];
    const safeAffectedMetric = resolveAllowedAffectedMetric(
      warning.affectedMetric,
      template,
      effectiveSet,
    );
    const filteredSourceRefs = filterEvidenceRefsForScope(
      warning.sourceRefs,
      effective,
      {
        isOwnerFullView: false,
        ...(catalog ? { catalog } : {}),
        ...(options.snapshot ? { snapshot: options.snapshot } : {}),
      },
    );

    const includeSafeDelta =
      template.allowOnePaisaDelta === true &&
      warning.deltaPaise !== undefined &&
      Math.abs(warning.deltaPaise) === 1;

    result.push({
      code: warning.code,
      severity: warning.severity,
      affectedMetric: safeAffectedMetric,
      message: template.message,
      ...(template.remedy !== undefined ? { remedy: template.remedy } : {}),
      ...(includeSafeDelta ? { deltaPaise: warning.deltaPaise } : {}),
      requiredCategory: matchingCategory,
      containsRestrictedIdentifiers: false,
      sourceRefs: filteredSourceRefs,
    });
  }

  return result;
}

// ---------------------------------------------------------------------------
// Disclosure-Matrix-Compliant Section Builders
// ---------------------------------------------------------------------------

function buildMonthlySalesSection(
  snapshot: CaseSnapshot,
  includeBuyerBreakdown: boolean,
): {
  readonly months: MonthlySalesRecord[];
  readonly annualNetSalesPaise: number;
  readonly includesBuyerBreakdown: boolean;
} {
  const months: MonthlySalesRecord[] = snapshot.monthlySales.map((m) => ({
    month: m.month,
    netSalesPaise: m.netSalesPaise,
    ...(m.grossSalesPaise !== undefined
      ? { grossSalesPaise: m.grossSalesPaise }
      : {}),
    invoiceCount: m.invoiceCount,
    ...(includeBuyerBreakdown && m.customerSalesPaise !== undefined
      ? { customerSalesPaise: { ...m.customerSalesPaise } }
      : {}),
  }));

  const annualNetSalesPaise = months.reduce(
    (sum, m) => sum + m.netSalesPaise,
    0,
  );

  return {
    months,
    annualNetSalesPaise,
    includesBuyerBreakdown: includeBuyerBreakdown,
  };
}

/**
 * Buyer concentration disclosure per PROJECT-PLAN.md §6:
 * Combined share of the three largest buyers ONLY (in basis points).
 */
function buildBuyerConcentrationSection(snapshot: CaseSnapshot): {
  readonly topThreeShareBps: number | null;
} {
  const totalNetSales = snapshot.customers.reduce(
    (sum, cust) => sum + cust.netSalesPaise,
    0,
  );
  const topThreeNetSalesPaise = [...snapshot.customers]
    .sort((a, b) => b.netSalesPaise - a.netSalesPaise)
    .slice(0, 3)
    .reduce((sum, cust) => sum + cust.netSalesPaise, 0);

  const topThreeShareBps =
    totalNetSales > 0
      ? Number(
          (BigInt(topThreeNetSalesPaise) * 10_000n +
            BigInt(totalNetSales) / 2n) /
            BigInt(totalNetSales),
        )
      : null;

  return { topThreeShareBps };
}

/**
 * Unpaid bills disclosure per PROJECT-PLAN.md §6:
 * Outstanding total, open bill count, and ageing bands ONLY.
 */
function buildUnpaidBillsSection(snapshot: CaseSnapshot): {
  readonly totalOutstandingPaise: number;
  readonly openInvoiceCount: number;
  readonly ageBands: AgeBandAggregate[];
} {
  const bandTotals: Record<
    AgeBandKey,
    { billCount: number; outstandingPaise: number }
  > = {
    "0_30": { billCount: 0, outstandingPaise: 0 },
    "31_60": { billCount: 0, outstandingPaise: 0 },
    "61_90": { billCount: 0, outstandingPaise: 0 },
    "91_plus": { billCount: 0, outstandingPaise: 0 },
  };

  let totalOutstandingPaise = 0;
  let openInvoiceCount = 0;

  for (const inv of snapshot.invoices) {
    totalOutstandingPaise += inv.outstandingPaise;

    if (inv.outstandingPaise > 0) {
      openInvoiceCount += 1;
      const band = classifyAgeBand(inv.ageDaysAtCutoff);
      bandTotals[band].billCount += 1;
      bandTotals[band].outstandingPaise += inv.outstandingPaise;
    }
  }

  const ageBands: AgeBandAggregate[] = (
    ["0_30", "31_60", "61_90", "91_plus"] as const
  ).map((band) => ({
    band,
    billCount: bandTotals[band].billCount,
    outstandingPaise: bandTotals[band].outstandingPaise,
  }));

  return {
    totalOutstandingPaise,
    openInvoiceCount,
    ageBands,
  };
}

function sanitizeInvoiceDueDate(
  dueDate: InvoiceRecord["dueDate"],
  isOwnerFullView: boolean,
): InvoiceRecord["dueDate"] {
  if (isOwnerFullView) {
    return { ...dueDate };
  }
  switch (dueDate.status) {
    case "present":
      return { status: "present", value: dueDate.value };
    case "missing":
      return {
        status: "missing",
        reason: "Contractual payment due dates are unavailable in this export.",
      };
    case "withheld":
      return {
        status: "withheld",
        ...(dueDate.requiredCategory !== undefined
          ? { requiredCategory: dueDate.requiredCategory }
          : {}),
      };
    case "invalid":
      return {
        status: "invalid",
        issueCode: dueDate.issueCode,
        message: "Due date value in source record is invalid.",
      };
  }
}

function buildInvoiceEvidenceSection(
  snapshot: CaseSnapshot,
  effectiveCategories: readonly DisclosureCategory[],
  options: FilterScopeOptions,
): { readonly invoices: InvoiceRecord[] } {
  const isOwnerFullView = Boolean(options.isOwnerFullView);
  const invoices: InvoiceRecord[] = snapshot.invoices.map((inv) => ({
    ...inv,
    dueDate: sanitizeInvoiceDueDate(inv.dueDate, isOwnerFullView),
    allocations: inv.allocations.map((alloc) => ({ ...alloc })),
    warnings: filterWarningsForScope(inv.warnings, effectiveCategories, options),
  }));

  return { invoices };
}

interface ProjectionMetadata {
  readonly viewerRole: ActorRole;
  readonly isOwnerPreview: boolean;
  readonly isOwnerFullView: boolean;
  readonly requestedCategories: readonly DisclosureCategory[];
}

/**
 * Single shared server-side case projection used for BOTH lender responses
 * and owner share previews, guaranteeing identical filtered output for any
 * given category subset.
 */
function projectCaseByCategories(
  snapshot: CaseSnapshot,
  application: LoanApplication,
  effectiveCategories: readonly DisclosureCategory[],
  meta: ProjectionMetadata,
): AuthorizedCaseView {
  const effectiveSet = new Set<DisclosureCategory>(effectiveCategories);
  const requestedSet = new Set<DisclosureCategory>(meta.requestedCategories);
  const catalog = meta.isOwnerFullView
    ? undefined
    : buildTrustedEvidenceCatalog(snapshot);

  const filterOptions: FilterScopeOptions = {
    isOwnerFullView: meta.isOwnerFullView,
    snapshot,
    ...(catalog ? { catalog } : {}),
  };

  const canSeeMonthlySales =
    meta.isOwnerFullView || effectiveSet.has("monthly_sales");
  const canSeeBuyerConcentration =
    meta.isOwnerFullView || effectiveSet.has("buyer_concentration");
  const canSeeUnpaidBills =
    meta.isOwnerFullView || effectiveSet.has("unpaid_bills");
  const canSeeCustomerDetail =
    meta.isOwnerFullView || effectiveSet.has("customer_detail");
  const canSeeDebtAndCash =
    meta.isOwnerFullView || effectiveSet.has("debt_and_cash");
  const canSeeInvoiceEvidence =
    meta.isOwnerFullView ||
    (effectiveSet.has("invoice_evidence") &&
      effectiveSet.has("customer_detail"));

  const closingCashPaise = computeClosingCashPaise(snapshot);

  const sections: AuthorizedCaseSections = {
    monthlySales: canSeeMonthlySales
      ? presentValue(
          buildMonthlySalesSection(snapshot, canSeeCustomerDetail),
        )
      : withheldValue("monthly_sales"),
    buyerConcentration: canSeeBuyerConcentration
      ? presentValue(buildBuyerConcentrationSection(snapshot))
      : withheldValue("buyer_concentration"),
    unpaidBills: canSeeUnpaidBills
      ? presentValue(buildUnpaidBillsSection(snapshot))
      : withheldValue("unpaid_bills"),
    customerDetail: canSeeCustomerDetail
      ? presentValue({
          customers: snapshot.customers.map((c) => ({ ...c })),
        })
      : withheldValue("customer_detail"),
    debtAndCash: canSeeDebtAndCash
      ? presentValue({
          debt: { ...snapshot.debt },
          monthlyCash: snapshot.monthlyCash.map((mc) => ({ ...mc })),
          closingCashPaise,
        })
      : withheldValue("debt_and_cash"),
    invoiceEvidence: canSeeInvoiceEvidence
      ? presentValue(
          buildInvoiceEvidenceSection(
            snapshot,
            effectiveCategories,
            filterOptions,
          ),
        )
      : withheldValue(
          !canSeeCustomerDetail && requestedSet.has("invoice_evidence")
            ? "customer_detail"
            : "invoice_evidence",
        ),
  };

  const pendingRequestCount = application.requests.filter(
    (req) => req.status === "pending",
  ).length;

  return {
    caseId: application.caseId,
    businessName: snapshot.businessName,
    purpose: application.purpose,
    requestedPrincipalPaise: application.terms.principalPaise,
    reportingPeriod: { ...snapshot.reportingPeriod },
    snapshotVersion: snapshot.schemaVersion,
    viewerRole: meta.viewerRole,
    isOwnerPreview: meta.isOwnerPreview,
    applicationStatus: application.status,
    scopeRevision: application.scopeRevision,
    grantedCategories: normalizeDisclosureCategories(effectiveCategories),
    withheldCategories: getWithheldCategories(effectiveCategories),
    pendingRequestCount,
    sections,
    warnings: filterWarningsForScope(
      snapshot.warnings,
      effectiveCategories,
      filterOptions,
    ),
  };
}

/** Read-only example for the supplied fictional case. Never expose application
 * fields, buyer identities, invoices or a user-selected loan in the example. */
export function projectDemoSummaries(snapshot: CaseSnapshot, app: LoanApplication) {
  const summaries: DisclosureCategory[] = [
    "monthly_sales", "buyer_concentration", "unpaid_bills", "debt_and_cash",
  ];
  const pristine = app.status === "draft" && app.applicationRevision === 0 && app.scopeRevision === 0;
  // Only a fresh demo has the example preset. A saved draft stays private.
  const allowed = pristine ? summaries : app.status === "draft" ? [] :
    summaries.filter(category => app.grantedCategories.includes(category));
  const { businessName, reportingPeriod, sections } = projectCaseByCategories(
    snapshot, app, allowed, {
      viewerRole: "lender", isOwnerPreview: false, isOwnerFullView: false,
      requestedCategories: allowed,
    },
  );
  return { businessName, reportingPeriod, sections };
}

/**
 * Projects a case snapshot for a server-verified viewer (`owner` or `lender`).
 */
export function projectCaseForViewer(
  viewer: VerifiedViewerContext,
  application: LoanApplication,
  snapshot: CaseSnapshot,
): AuthorizedCaseView {
  assertVerifiedViewer(viewer, {
    caseId: application.caseId,
    ownerId: application.ownerId,
    lenderId: application.lenderId,
  });

  if (snapshot.caseId !== application.caseId) {
    throw new HorizonApiError(
      "FORBIDDEN",
      "Snapshot caseId does not match the target application.",
    );
  }

  const effectiveLenderCategories = resolveEffectiveLenderCategories(
    application.grantedCategories,
  );

  if (viewer.role === "owner") {
    return projectCaseByCategories(
      snapshot,
      application,
      effectiveLenderCategories,
      {
        viewerRole: "owner",
        isOwnerPreview: false,
        isOwnerFullView: true,
        requestedCategories: application.grantedCategories,
      },
    );
  }

  if (application.status === "draft") {
    throw new HorizonApiError(
      "FORBIDDEN",
      "Application has not been submitted for lender review.",
    );
  }

  return projectCaseByCategories(
    snapshot,
    application,
    effectiveLenderCategories,
    {
      viewerRole: "lender",
      isOwnerPreview: false,
      isOwnerFullView: false,
      requestedCategories: application.grantedCategories,
    },
  );
}

/**
 * Projects an owner's proposed disclosure categories through the exact same
 * server-side lender filtering pipeline without mutating persisted grants.
 */
export function projectOwnerSharePreview(
  viewer: VerifiedViewerContext,
  application: LoanApplication,
  snapshot: CaseSnapshot,
  proposedCategories: readonly DisclosureCategory[],
  cascadeDependentRemovals = true,
): {
  readonly effectiveCategories: DisclosureCategory[];
  readonly addedCategories: DisclosureCategory[];
  readonly revokedCategories: DisclosureCategory[];
  readonly cascadedRemovals: DisclosureCategory[];
  readonly previewCase: AuthorizedCaseView;
} {
  assertVerifiedViewer(viewer, {
    caseId: application.caseId,
    ownerId: application.ownerId,
    lenderId: application.lenderId,
  });
  assertViewerRole(viewer, "owner", "preview lender disclosure");

  if (snapshot.caseId !== application.caseId) {
    throw new HorizonApiError(
      "FORBIDDEN",
      "Snapshot caseId does not match the target application.",
    );
  }

  const plan = planPermissionUpdate({
    currentCategories: application.grantedCategories,
    currentScopeRevision: application.scopeRevision,
    expectedScopeRevision: application.scopeRevision,
    proposedCategories,
    cascadeDependentRemovals,
  });

  const previewCase = projectCaseByCategories(
    snapshot,
    application,
    plan.effectiveCategories,
    {
      viewerRole: "owner",
      isOwnerPreview: true,
      isOwnerFullView: false,
      requestedCategories: proposedCategories,
    },
  );

  return {
    effectiveCategories: plan.effectiveCategories,
    addedCategories: plan.addedCategories,
    revokedCategories: plan.revokedCategories,
    cascadedRemovals: plan.cascadedRemovals,
    previewCase,
  };
}

function getNextActionRole(status: LoanApplication["status"]): ActorRole | null {
  switch (status) {
    case "draft":
    case "information_requested":
      return "owner";
    case "submitted":
    case "under_review":
    case "owner_responded":
      return "lender";
    case "approved":
    case "conditional":
    case "declined":
      return null;
  }
}

export function projectTimelineEventForViewer(
  event: LoanApplication["timeline"][number],
  viewerRole: ActorRole,
): VisibleTimelineEvent {
  const {
    privateNote,
    privateNoteAuthorRole,
    ...publicFields
  } = event;

  return {
    ...publicFields,
    affectedCategories: [...publicFields.affectedCategories],
    ...(privateNote !== undefined && privateNoteAuthorRole === viewerRole
      ? { ownPrivateNote: privateNote }
      : {}),
  };
}

/**
 * Projects the loan application, requests, decision, and timeline for a
 * server-verified viewer while isolating private notes across roles and
 * filtering nested decision evidence links through the trusted allowlist.
 */
export function projectApplicationForViewer(
  viewer: VerifiedViewerContext,
  application: LoanApplication,
  snapshot?: CaseSnapshot,
): ProjectedApplicationView {
  assertVerifiedViewer(viewer, {
    caseId: application.caseId,
    ownerId: application.ownerId,
    lenderId: application.lenderId,
  });

  if (viewer.role === "lender" && application.status === "draft") {
    throw new HorizonApiError(
      "FORBIDDEN",
      "Application has not been submitted for lender review.",
    );
  }

  const effectiveCategories = resolveEffectiveLenderCategories(
    application.grantedCategories,
  );

  const filterOptions: FilterScopeOptions = {
    isOwnerFullView: viewer.role === "owner",
    ...(snapshot ? { snapshot } : {}),
  };

  let projectedDecision:
    | LoanApplication["decision"]
    | OwnerVisibleCreditDecision = null;

  if (application.decision !== null) {
    const filteredEvidence = filterEvidenceRefsForScope(
      application.decision.supportingEvidence,
      effectiveCategories,
      filterOptions,
    );

    if (viewer.role === "owner") {
      const {
        privateNote: _omittedPrivateNote,
        refusalRationale: _omittedRefusalRationale,
        draftInvalidated: _omittedDraftFlag,
        ...ownerFields
      } = application.decision;
      void _omittedPrivateNote;
      void _omittedRefusalRationale;
      void _omittedDraftFlag;

      projectedDecision = {
        ...ownerFields,
        conditions: [...ownerFields.conditions],
        supportingEvidence: filteredEvidence,
      };
    } else {
      projectedDecision = {
        ...application.decision,
        conditions: [...application.decision.conditions],
        supportingEvidence: filteredEvidence,
      };
    }
  }

  const pendingRequests = application.requests
    .filter((req) => req.status === "pending")
    .map((req) => ({ ...req }));
  const resolvedRequests = application.requests
    .filter((req) => req.status !== "pending")
    .map((req) => ({ ...req }));

  // The lender's history starts at submission. What the owner tried out while
  // drafting, including categories shared and withdrawn, stays with the owner.
  const timeline = application.timeline
    .filter((event) => viewer.role === "owner" || event.toStatus !== "draft")
    .map((event) => projectTimelineEventForViewer(event, viewer.role));

  return {
    applicationId: application.applicationId,
    caseId: application.caseId,
    purpose: application.purpose,
    terms: { ...application.terms },
    status: application.status,
    viewerRole: viewer.role,
    applicationRevision: application.applicationRevision,
    scopeRevision: application.scopeRevision,
    grantedCategories: effectiveCategories,
    withheldCategories: getWithheldCategories(effectiveCategories),
    pendingRequests,
    resolvedRequests,
    decision: projectedDecision,
    ...(viewer.role === "lender"
      ? {
          decisionDraftFlaggedForReview:
            application.decisionDraftFlaggedForReview,
        }
      : {}),
    timeline,
    nextActionRole: getNextActionRole(application.status),
    updatedAt: application.updatedAt,
  };
}
