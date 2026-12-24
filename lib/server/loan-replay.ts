import {
  assertScopeRevisionMatch,
  projectCaseForViewer,
  type VerifiedViewerContext,
} from "@/lib/access";
import type { LoadedCase } from "@/lib/case/load";
import {
  invalidValue,
  type LoanApplication,
  type LoanReplayRequest,
  type LoanReplayResult,
  presentValue,
  withheldValue,
} from "@/lib/contracts";
import { emiPaise, replayLoan } from "@/lib/finance";

/**
 * The EMI needs only the proposed terms. Cash balances and coverage are
 * calculated only after the viewer's access to them has been confirmed.
 */
export function replayLoanForViewer(
  viewer: VerifiedViewerContext,
  application: LoanApplication,
  { snapshot, source }: LoadedCase,
  { scenario, expectedScopeRevision }: LoanReplayRequest,
): LoanReplayResult {
  const view = projectCaseForViewer(viewer, application, snapshot);
  if (expectedScopeRevision !== undefined) {
    assertScopeRevisionMatch(expectedScopeRevision, application.scopeRevision);
  }

  const base = {
    caseId: application.caseId,
    scopeRevision: application.scopeRevision,
    scenario,
    // Message keys in finance.json, so each screen shows its own language.
    assumptions: ["machineAssumptions", "historicalOnly"],
  };

  if (view.sections.debtAndCash.status !== "present") {
    return {
      ...base,
      monthlyEmiPaise: emiPaise(scenario.annualRateBps, scenario.termMonths),
      months: withheldValue("debt_and_cash"),
      weakestMonth: withheldValue("debt_and_cash"),
      historicalCoverageRatioX100: withheldValue("debt_and_cash"),
      warnings: [],
      evidence: [],
    };
  }

  const { value } = replayLoan(
    source,
    scenario.annualRateBps,
    scenario.termMonths,
  );
  const months = value.months.map((month, index) => ({
    month: month.month,
    recordedClosingCashPaise: month.recordedPaise,
    cumulativeNewEmiPaise: (index + 1) * value.emiPaise,
    adjustedClosingCashPaise: month.adjustedPaise,
  }));
  const weakest = months.find((m) => m.month === value.weakest.month);

  return {
    ...base,
    monthlyEmiPaise: value.emiPaise,
    months: presentValue(months),
    weakestMonth: weakest
      ? presentValue(weakest)
      : invalidValue("INVALID_AMOUNT", "Weakest month unavailable"),
    historicalCoverageRatioX100:
      value.coverage !== null && value.coverage >= 0
        ? presentValue(Math.round(value.coverage * 100))
        : invalidValue("INVALID_AMOUNT", "Coverage unavailable"),
    warnings: view.warnings.filter(
      (warning) => warning.requiredCategory === "debt_and_cash",
    ),
    evidence: [
      {
        sourceType: "derived",
        sourceId: "loan-replay-summary",
        date: snapshot.reportingPeriod.cutoffDate,
        requiredCategory: "debt_and_cash",
      },
    ],
  };
}
