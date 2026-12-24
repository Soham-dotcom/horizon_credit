import { describe, expect, it } from "vitest";
import {
  createVerifiedServerViewer,
  DEFAULT_GRANTED_CATEGORIES,
  filterEvidenceRefsForScope,
  filterWarningsForScope,
  projectCaseForViewer,
  projectOwnerSharePreview,
  resolveEffectiveLenderCategories,
} from "@/lib/access";
import {
  AuthorizedCaseViewSchema,
  DISCLOSURE_CATEGORIES,
  type DisclosureCategory,
  type LoanApplication,
} from "@/lib/contracts";
import {
  ADVERSARIAL_CANARY_TOKENS,
  buildSyntheticApplication,
  buildSyntheticCaseSnapshot,
  RESTRICTED_BANK_NAME,
  RESTRICTED_CASH_NAME,
  RESTRICTED_PURCHASE_VCH,
  RESTRICTED_STOCK_NAME,
  RESTRICTED_SUPPLIER_NAME,
  SYNTHETIC_CUSTOMERS,
  SYNTHETIC_INVOICE_IDS,
  SYNTHETIC_MEMBERSHIP,
  SYNTHETIC_RECEIPT_IDS,
} from "./fixtures";

function getAll64CategorySubsets(): DisclosureCategory[][] {
  const subsets: DisclosureCategory[][] = [];
  const total = 1 << DISCLOSURE_CATEGORIES.length; // 64
  for (let mask = 0; mask < total; mask += 1) {
    const subset: DisclosureCategory[] = [];
    for (let bit = 0; bit < DISCLOSURE_CATEGORIES.length; bit += 1) {
      if ((mask & (1 << bit)) !== 0) {
        subset.push(DISCLOSURE_CATEGORIES[bit]!);
      }
    }
    subsets.push(subset);
  }
  return subsets;
}

describe("M2.5 Exhaustive 64-Combination Permission Matrix & Allowlist Leakage Prevention", () => {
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

  it("defaults to zero categories shared and exposes no financial metrics or warnings when nothing is shared", () => {
    expect(DEFAULT_GRANTED_CATEGORIES).toEqual([]);

    const app = buildSyntheticApplication({
      grantedCategories: [...DEFAULT_GRANTED_CATEGORIES],
    });
    const lenderView = projectCaseForViewer(lenderViewer, app, snapshot);

    expect(lenderView.grantedCategories).toEqual([]);
    expect(lenderView.withheldCategories).toEqual([...DISCLOSURE_CATEGORIES]);
    expect(lenderView.warnings).toEqual([]);
    expect(lenderView.sections.monthlySales.status).toBe("withheld");
    expect(lenderView.sections.buyerConcentration.status).toBe("withheld");
    expect(lenderView.sections.unpaidBills.status).toBe("withheld");
    expect(lenderView.sections.customerDetail.status).toBe("withheld");
    expect(lenderView.sections.debtAndCash.status).toBe("withheld");
    expect(lenderView.sections.invoiceEvidence.status).toBe("withheld");
  });

  it("verifies every one of all 64 (2^6) permission subsets for allowlist zero-leakage and owner-preview parity", () => {
    const all64Subsets = getAll64CategorySubsets();
    expect(all64Subsets).toHaveLength(64);

    let validSubsetsChecked = 0;
    let invalidDependencySubsetsChecked = 0;

    for (const subset of all64Subsets) {
      const hasCustomerDetail = subset.includes("customer_detail");
      const hasInvoiceEvidence = subset.includes("invoice_evidence");
      const effective = resolveEffectiveLenderCategories(subset);
      const effectiveSet = new Set(effective);

      const baseApp = buildSyntheticApplication({
        grantedCategories: hasInvoiceEvidence && !hasCustomerDetail ? [] : subset,
      });
      const appForProjection: LoanApplication =
        hasInvoiceEvidence && !hasCustomerDetail
          ? { ...baseApp, grantedCategories: subset }
          : baseApp;

      const lenderView = projectCaseForViewer(
        lenderViewer,
        appForProjection,
        snapshot,
      );

      expect(() => AuthorizedCaseViewSchema.parse(lenderView)).not.toThrow();

      const serialized = JSON.stringify(lenderView).toLowerCase();

      // 1. Always-restricted identifiers AND adversarial free-text canary tokens MUST NEVER appear
      expect(serialized).not.toContain(RESTRICTED_BANK_NAME.toLowerCase());
      expect(serialized).not.toContain(RESTRICTED_CASH_NAME.toLowerCase());
      expect(serialized).not.toContain(RESTRICTED_SUPPLIER_NAME.toLowerCase());
      expect(serialized).not.toContain(RESTRICTED_STOCK_NAME.toLowerCase());
      expect(serialized).not.toContain(RESTRICTED_PURCHASE_VCH.toLowerCase());
      for (const canary of ADVERSARIAL_CANARY_TOKENS) {
        expect(serialized).not.toContain(canary.toLowerCase());
      }

      // 2. Section-level presence/withheld verification
      expect(lenderView.sections.monthlySales.status).toBe(
        effectiveSet.has("monthly_sales") ? "present" : "withheld",
      );
      expect(lenderView.sections.buyerConcentration.status).toBe(
        effectiveSet.has("buyer_concentration") ? "present" : "withheld",
      );
      expect(lenderView.sections.unpaidBills.status).toBe(
        effectiveSet.has("unpaid_bills") ? "present" : "withheld",
      );
      expect(lenderView.sections.customerDetail.status).toBe(
        effectiveSet.has("customer_detail") ? "present" : "withheld",
      );
      expect(lenderView.sections.debtAndCash.status).toBe(
        effectiveSet.has("debt_and_cash") ? "present" : "withheld",
      );
      expect(lenderView.sections.invoiceEvidence.status).toBe(
        effectiveSet.has("invoice_evidence") ? "present" : "withheld",
      );

      // 3. Monthly sales must strip buyer contributions whenever customer_detail is withheld
      if (lenderView.sections.monthlySales.status === "present") {
        expect(
          lenderView.sections.monthlySales.value.includesBuyerBreakdown,
        ).toBe(effectiveSet.has("customer_detail"));
        for (const m of lenderView.sections.monthlySales.value.months) {
          if (effectiveSet.has("customer_detail")) {
            expect(m.customerSalesPaise).toBeDefined();
          } else {
            expect(m.customerSalesPaise).toBeUndefined();
          }
        }
      }

      // 4. Customer names/IDs must NEVER leak when customer_detail is withheld
      if (!effectiveSet.has("customer_detail")) {
        for (const cust of SYNTHETIC_CUSTOMERS) {
          expect(serialized).not.toContain(cust.id.toLowerCase());
          expect(serialized).not.toContain(cust.name.toLowerCase());
        }
      }

      // 5. Invoice and receipt IDs must NEVER leak unless BOTH customer_detail AND invoice_evidence are granted
      if (!effectiveSet.has("invoice_evidence")) {
        for (const invId of SYNTHETIC_INVOICE_IDS) {
          expect(serialized).not.toContain(invId.toLowerCase());
        }
        for (const rcId of SYNTHETIC_RECEIPT_IDS) {
          expect(serialized).not.toContain(rcId.toLowerCase());
        }
      }

      // 6. Fail-closed dependency check vs owner-preview parity
      if (hasInvoiceEvidence && !hasCustomerDetail) {
        invalidDependencySubsetsChecked += 1;
        expect(effectiveSet.has("invoice_evidence")).toBe(false);
        expect(lenderView.sections.invoiceEvidence.status).toBe("withheld");
      } else {
        validSubsetsChecked += 1;
        const preview = projectOwnerSharePreview(
          ownerViewer,
          buildSyntheticApplication({ grantedCategories: [] }),
          snapshot,
          subset,
        );
        expect(preview.previewCase.isOwnerPreview).toBe(true);
        expect(preview.previewCase.grantedCategories).toEqual(
          lenderView.grantedCategories,
        );
        expect(preview.previewCase.withheldCategories).toEqual(
          lenderView.withheldCategories,
        );
        expect(preview.previewCase.sections).toEqual(lenderView.sections);
        expect(preview.previewCase.warnings).toEqual(lenderView.warnings);
      }
    }

    expect(validSubsetsChecked).toBe(48);
    expect(invalidDependencySubsetsChecked).toBe(16);
  });

  it("restricts buyer_concentration-only access strictly to combined share and unpaid_bills-only access to outstanding totals, counts, and age bands", () => {
    // Concentration-only: MUST expose ONLY topThreeShareBps (no rupee sales totals, no customer counts)
    const concentrationApp = buildSyntheticApplication({
      grantedCategories: ["buyer_concentration"],
    });
    const concView = projectCaseForViewer(
      lenderViewer,
      concentrationApp,
      snapshot,
    );
    expect(concView.sections.buyerConcentration.status).toBe("present");
    if (concView.sections.buyerConcentration.status === "present") {
      expect(Object.keys(concView.sections.buyerConcentration.value)).toEqual([
        "topThreeShareBps",
      ]);
      // Top 3 (50M + 30M + 20M = 100M) / Total (110M) = 9091 bps (90.91%)
      expect(concView.sections.buyerConcentration.value.topThreeShareBps).toBe(
        9091,
      );
    }
    const concJson = JSON.stringify(concView);
    expect(concJson).not.toContain("topThreeNetSalesPaise");
    expect(concJson).not.toContain("totalCustomerCount");
    expect(concJson).not.toContain("100000000");
    expect(concJson).not.toContain("110000000");

    // Unpaid-bills-only: MUST expose ONLY totalOutstandingPaise, openInvoiceCount, ageBands (no gross billed or total received!)
    const unpaidApp = buildSyntheticApplication({
      grantedCategories: ["unpaid_bills"],
    });
    const unpaidView = projectCaseForViewer(lenderViewer, unpaidApp, snapshot);
    expect(unpaidView.sections.unpaidBills.status).toBe("present");
    if (unpaidView.sections.unpaidBills.status === "present") {
      expect(Object.keys(unpaidView.sections.unpaidBills.value).sort()).toEqual(
        ["ageBands", "openInvoiceCount", "totalOutstandingPaise"],
      );
      expect(unpaidView.sections.unpaidBills.value.totalOutstandingPaise).toBe(
        70800000,
      );
      expect(unpaidView.sections.unpaidBills.value.openInvoiceCount).toBe(3);
    }
    const unpaidJson = JSON.stringify(unpaidView);
    expect(unpaidJson).not.toContain("totalGrossBilledPaise");
    expect(unpaidJson).not.toContain("totalReceivedPaise");
    expect(unpaidJson).not.toContain("129800000");
    expect(unpaidJson).not.toContain("59000000");
  });

  it("gives the verified owner full non-preview access while reporting current lender grants accurately", () => {
    const app = buildSyntheticApplication({
      grantedCategories: ["monthly_sales"],
    });
    const ownerView = projectCaseForViewer(ownerViewer, app, snapshot);

    expect(ownerView.viewerRole).toBe("owner");
    expect(ownerView.isOwnerPreview).toBe(false);
    expect(ownerView.grantedCategories).toEqual(["monthly_sales"]);
    expect(ownerView.sections.monthlySales.status).toBe("present");
    expect(ownerView.sections.buyerConcentration.status).toBe("present");
    expect(ownerView.sections.unpaidBills.status).toBe("present");
    expect(ownerView.sections.customerDetail.status).toBe("present");
    expect(ownerView.sections.debtAndCash.status).toBe("present");
    expect(ownerView.sections.invoiceEvidence.status).toBe("present");
    expect(ownerView.warnings).toHaveLength(snapshot.warnings.length);
  });

  it("filters nested EvidenceRefs via server allowlist and strips untrusted warning text, affectedMetric, remedies, and labels", () => {
    const filteredRefs = filterEvidenceRefsForScope(
      [
        {
          sourceType: "invoice",
          sourceId: SYNTHETIC_INVOICE_IDS[0],
          requiredCategory: "invoice_evidence",
          label: "CANARY-LABEL-SECRET",
        },
        {
          sourceType: "receipt",
          sourceId: SYNTHETIC_RECEIPT_IDS[0],
        },
        {
          sourceType: "voucher",
          sourceId: RESTRICTED_PURCHASE_VCH,
          requiredCategory: "monthly_sales",
        },
        {
          sourceType: "stock_item",
          sourceId: RESTRICTED_STOCK_NAME,
          requiredCategory: "monthly_sales",
        },
        {
          sourceType: "ledger",
          sourceId: RESTRICTED_BANK_NAME,
          requiredCategory: "customer_detail",
        },
        {
          sourceType: "derived",
          sourceId: "monthly-sales-summary",
          requiredCategory: "monthly_sales",
          label: "CANARY-LABEL-SECRET",
        },
        {
          sourceType: "derived",
          sourceId: "monthly-sales-summary",
          requiredCategory: "monthly_sales",
          amountPaise: 999999999, // fabricated amount -> dropped
        },
      ],
      ["monthly_sales"],
      { isOwnerFullView: false, snapshot },
    );

    expect(filteredRefs).toEqual([
      {
        sourceType: "derived",
        sourceId: "monthly-sales-summary",
        date: "2026-11-30",
        amountPaise: 110000000,
        requiredCategory: "monthly_sales",
      },
    ]);

    const filteredWarnings = filterWarningsForScope(
      snapshot.warnings,
      ["monthly_sales"],
      { isOwnerFullView: false, snapshot },
    );
    expect(filteredWarnings).toHaveLength(1);
    const serializedWarning = JSON.stringify(filteredWarnings[0]).toLowerCase();
    for (const canary of ADVERSARIAL_CANARY_TOKENS) {
      expect(serializedWarning).not.toContain(canary.toLowerCase());
    }
    expect(filteredWarnings[0]?.affectedMetric).toBe("data_quality_notice");
    expect(filteredWarnings[0]?.sourceRefs).toEqual([
      {
        sourceType: "derived",
        sourceId: "monthly-sales-summary",
        date: "2026-11-30",
        amountPaise: 110000000,
        requiredCategory: "monthly_sales",
      },
    ]);
  });
});
