import { createTranslator } from "next-intl";
import {
  filterEvidenceRefsForScope,
  projectCaseForViewer,
  resolveEffectiveLenderCategories,
  type VerifiedViewerContext,
} from "@/lib/access";
import type { LoadedCase } from "@/lib/case/load";
import {
  DISCLOSURE_CATEGORIES,
  type DisclosureCategory,
  type EvidenceRef,
  type LoanApplication,
} from "@/lib/contracts";
import {
  cashFlow,
  collections,
  concentration,
  emiPaise,
  invoiceEvidence,
  obligations,
  receivables,
  replayLoan,
  revenue,
  salesChange,
  salesDip,
} from "@/lib/finance";
import {
  formatCompactInrFromPaise,
  formatInrFromPaise,
  formatIsoDate,
  formatMonthKey,
} from "@/lib/format";
import type { AppLocale } from "@/lib/i18n/config";
import { loadLocaleMessages } from "@/lib/i18n/messages";
import { billHref, customerHref } from "@/lib/server/collections";
import type { AskAction } from "./actions";

/** One answer, complete without a model. The model may only reword `answer`. */
export interface CheckedResult {
  readonly answer: string;
  readonly figures: readonly { readonly label: string; readonly value: string }[];
  readonly howCalculated?: string;
  readonly limitation?: string;
  readonly evidence: readonly EvidenceRef[];
  readonly blocked: readonly DisclosureCategory[];
  readonly nextAction?: string;
  readonly nextHref?: string;
  /** False for refusals and fixed guidance, which are never sent to a model. */
  readonly mayReword: boolean;
}

export async function runAction(
  action: AskAction,
  {
    viewer,
    application,
    loaded,
    language,
  }: {
    readonly viewer: VerifiedViewerContext;
    readonly application: LoanApplication;
    readonly loaded: LoadedCase;
    readonly language: AppLocale;
  },
): Promise<CheckedResult> {
  const { snapshot, source } = loaded;
  const isOwner = viewer.role === "owner";
  // The lender's own filter runs first. It throws before submission.
  const { sections } = projectCaseForViewer(viewer, application, snapshot);
  const shared: Record<DisclosureCategory, boolean> = {
    monthly_sales: sections.monthlySales.status === "present",
    buyer_concentration: sections.buyerConcentration.status === "present",
    unpaid_bills: sections.unpaidBills.status === "present",
    customer_detail: sections.customerDetail.status === "present",
    debt_and_cash: sections.debtAndCash.status === "present",
    invoice_evidence: sections.invoiceEvidence.status === "present",
  };
  const can = (category: DisclosureCategory) => isOwner || shared[category];

  const messages = await loadLocaleMessages(language);
  const t = createTranslator({ locale: language, messages, namespace: "common.ask" }) as unknown as (
    key: string,
    values?: Record<string, string | number>,
  ) => string;
  const tCategory = createTranslator({ locale: language, messages, namespace: "owner.categories" }) as unknown as (
    key: string,
  ) => string;

  const exact = (paise: number) => formatInrFromPaise(paise);
  // Keeps a minus sign on the same line as its amount.
  const short = (paise: number) =>
    formatCompactInrFromPaise(paise, language).replace("₹", "\u2060₹");
  const date = (iso: string) => formatIsoDate(iso, language);
  const monthName = (key: string) => formatMonthKey(key, language);
  const size = (value: number | null) => Math.abs(value ?? 0).toFixed(2);
  const signed = (value: number | null) => `${(value ?? 0) < 0 ? "−" : "+"}${size(value)}%`;
  const names = (list: readonly DisclosureCategory[]) =>
    list.map((c) => tCategory(`${c}.name`)).join(", ");
  const cutoff = snapshot.reportingPeriod.cutoffDate;

  const say = (...parts: (string | false)[]) => parts.filter(Boolean).join(" ");
  const figure = (key: string, value: string, values?: Record<string, string>) => ({
    label: t(`figures.${key}`, values),
    value,
  });
  const derived = (sourceId: string, requiredCategory: DisclosureCategory): EvidenceRef => ({
    sourceType: "derived",
    sourceId,
    requiredCategory,
  });
  const sources = (refs: EvidenceRef[]) =>
    filterEvidenceRefsForScope(refs, application.grantedCategories, {
      snapshot,
      isOwnerFullView: isOwner,
    });
  const next = (key: string, href: string) =>
    isOwner ? { nextAction: t(`next.${key}`), nextHref: href } : {};
  const fixed = (answer: string): CheckedResult => ({
    answer, figures: [], evidence: [], blocked: [], mayReword: false,
  });
  /** Says nothing about what is hidden, not even whether it exists. */
  const blocked = (...categories: DisclosureCategory[]): CheckedResult => {
    const needed = categories.filter((c) => !can(c));
    // Only the lender's own answered request may be called a refusal.
    const declined = needed.filter(
      (c) => application.requests.findLast((r) => r.category === c)?.status === "declined",
    );
    const unasked = needed.filter((c) => !declined.includes(c));
    return {
      ...fixed(
        say(
          declined.length > 0 && t("answers.declined", { list: names(declined) }),
          unasked.length > 0 && t("answers.blocked", { list: names(unasked) }),
        ),
      ),
      blocked: needed,
      nextAction: t("next.request"),
    };
  };

  switch (action.name) {
    case "who_to_call": {
      if (!can("customer_detail")) {
        return blocked("customer_detail");
      }
      const [first] = collections(source).value.rows;
      if (!first) {
        return fixed(t("answers.unsupported"));
      }
      return {
        answer: t("answers.call", {
          customer: first.name,
          count: first.priorityInvoiceIds.length,
          older: short(first.over60Paise),
          total: short(first.outstandingPaise),
        }),
        figures: [
          figure("older", exact(first.over60Paise)),
          figure("customerTotal", exact(first.outstandingPaise)),
        ],
        howCalculated: t("method.call"),
        limitation: t("limit.terms"),
        evidence: sources([
          derived("customer-detail-summary", "customer_detail"),
          ...first.priorityInvoiceIds.map(
            (sourceId): EvidenceRef => ({ sourceType: "invoice", sourceId, requiredCategory: "invoice_evidence" }),
          ),
        ]),
        blocked: [],
        ...next("call", customerHref(first.name, "priority")),
        mayReword: true,
      };
    }

    case "unpaid_bills": {
      if (!can("unpaid_bills")) {
        return blocked("unpaid_bills");
      }
      const { openPaise, count, bands } = receivables(source).value;
      const older = bands.filter((b) => b.minDays > 60);
      const olderPaise = older.reduce((sum, b) => sum + b.outstandingPaise, 0);
      return {
        answer: t("answers.unpaid", {
          total: short(openPaise),
          count,
          older: short(olderPaise),
          olderCount: older.reduce((sum, b) => sum + b.count, 0),
        }),
        figures: [
          figure("total", exact(openPaise)),
          figure("older", exact(olderPaise)),
          figure("bills", String(count)),
        ],
        howCalculated: t("method.unpaid", { date: date(cutoff) }),
        limitation: t("limit.terms"),
        evidence: sources([derived("unpaid-bills-summary", "unpaid_bills")]),
        blocked: [],
        ...next("unpaid", "/owner/collections"),
        mayReword: true,
      };
    }

    case "bill_detail": {
      // Checked before looking the number up, so a guess is never confirmed.
      if (!can("customer_detail") || !can("invoice_evidence")) {
        return blocked("customer_detail", "invoice_evidence");
      }
      const known = snapshot.invoices.find((i) => i.invoiceId === action.invoiceId?.toUpperCase());
      if (!known) {
        return fixed(t("answers.billMissing"));
      }
      const bill = invoiceEvidence(source, known.invoiceId).value;
      const last = bill.payments.at(-1);
      const open = bill.outstandingPaise > 0;
      return {
        answer: open
          ? t("answers.billOpen", {
              id: bill.invoiceId,
              date: date(bill.issuedOn),
              open: exact(bill.outstandingPaise),
              days: bill.ageDays ?? 0,
            })
          : t("answers.billPaid", {
              id: bill.invoiceId,
              date: date(bill.issuedOn),
              gross: exact(bill.grossPaise),
              paidOn: last ? date(last.paidOn) : "",
              days: bill.settlementDays ?? 0,
            }),
        figures: [
          figure("open", exact(bill.outstandingPaise)),
          figure("gross", exact(bill.grossPaise)),
          ...(last && !open ? [figure("paidOn", date(last.paidOn))] : []),
        ],
        howCalculated: t("method.bill"),
        ...(open ? { limitation: t("limit.terms") } : {}),
        evidence: sources([
          { sourceType: "invoice", sourceId: bill.invoiceId, requiredCategory: "invoice_evidence" },
          ...bill.payments.map(
            (p): EvidenceRef => ({ sourceType: "receipt", sourceId: p.receiptId, requiredCategory: "invoice_evidence" }),
          ),
        ]),
        blocked: [],
        ...next("bill", billHref(bill.invoiceId, "priority")),
        mayReword: true,
      };
    }

    case "sales_dip":
    case "sales_year":
    case "sales_month": {
      if (!can("monthly_sales")) {
        return blocked("monthly_sales");
      }
      const common = {
        howCalculated: t("method.sales"),
        evidence: sources([derived("monthly-sales-summary", "monthly_sales")]),
        blocked: [],
        ...next("sales", "/owner/sales"),
        mayReword: true,
      };
      if (action.name === "sales_month") {
        const months = revenue(source).value.months;
        const index = months.findIndex((m) => m.month === action.month);
        const row = months[index];
        if (!row) {
          return fixed(t("answers.unsupported"));
        }
        // July is only meaningful beside May, the month before the fall.
        const others = [
          months[index - 1]?.month,
          action.compareTo ?? (action.month === "2026-07" ? "2026-05" : undefined),
        ].filter((m, i, all): m is string => m !== undefined && m !== row.month && all.indexOf(m) === i);
        const changes = others.map((other) => ({
          other,
          ...salesChange(source, other, row.month, "summary").value,
        }));
        return {
          ...common,
          answer: say(
            t("answers.month", { month: monthName(row.month), sales: short(row.netSalesPaise) }),
            ...changes.map((c) =>
              t(c.changePaise < 0 ? "answers.down" : "answers.up", {
                percent: size(c.changePercent),
                other: monthName(c.other),
              }),
            ),
          ),
          figures: [
            figure("sales", exact(row.netSalesPaise), { month: monthName(row.month) }),
            ...changes.map((c) =>
              figure("change", `${formatInrFromPaise(c.changePaise, { showPositiveSign: true })} (${signed(c.changePercent)})`, {
                month: monthName(c.other),
              }),
            ),
          ],
          limitation: t("limit.cause"),
        };
      }

      const dip = salesDip(source, can("customer_detail") ? "buyer" : "summary");
      const june = dip.june.value;
      const july = dip.julyVsMay.value;
      const august = dip.august.value.toPaise;
      if (action.name === "sales_year") {
        const { value } = revenue(source);
        return {
          ...common,
          answer: t("answers.year", {
            total: short(value.annualNetSalesPaise),
            average: short(value.averageMonthlyPaise),
            lowMonth: monthName(value.lowest.month),
            low: short(value.lowest.netSalesPaise),
            highMonth: monthName(value.highest.month),
            high: short(value.highest.netSalesPaise),
            junePercent: size(june.changePercent),
            august: short(august),
          }),
          figures: [
            figure("year", exact(value.annualNetSalesPaise)),
            figure("average", exact(value.averageMonthlyPaise)),
            figure("june", signed(june.changePercent)),
            figure("august", exact(august)),
          ],
          limitation: t("limit.season"),
        };
      }
      const fall = june.contributions.reduce<(typeof june.contributions)[number] | null>(
        (low, c) => (c.changePaise < (low?.changePaise ?? 0) ? c : low),
        null,
      );
      return {
        ...common,
        answer: say(
          t("answers.dip", {
            may: short(june.fromPaise),
            june: short(june.toPaise),
            junePercent: size(june.changePercent),
            july: short(july.toPaise),
            julyPercent: size(july.changePercent),
            august: short(august),
          }),
          fall !== null &&
            t("answers.dipBuyer", {
              buyer: fall.name,
              amount: short(Math.abs(fall.changePaise)),
              percent: size(fall.contributionPercent),
            }),
        ),
        figures: [
          figure("june", `${exact(june.changePaise)} (${signed(june.changePercent)})`),
          figure("july", `${exact(july.changePaise)} (${signed(july.changePercent)})`),
          figure("august", exact(august)),
          ...(fall ? [figure("buyer", exact(fall.changePaise), { name: fall.name })] : []),
        ],
        limitation: t("limit.cause"),
      };
    }

    case "buyer_risk": {
      const named = can("customer_detail");
      if (action.wantsNames && !named) {
        return blocked("customer_detail");
      }
      if (!named && !can("buyer_concentration")) {
        return blocked("buyer_concentration");
      }
      const percent = (concentration(source).value.topThreePercent ?? 0).toFixed(2);
      const top = named
        ? [...collections(source).value.rows].sort((a, b) => b.netSalesPaise - a.netSalesPaise).slice(0, 3)
        : [];
      return {
        answer: say(
          t("answers.buyers", { percent }),
          named &&
            t("answers.buyerNames", {
              list: top
                .map((c) => t("answers.buyerDays", { name: c.name, days: c.medianPaidDays ?? 0 }))
                .join(", "),
            }),
          named && top.every((c) => c.over60Paise === 0) && t("answers.buyersCurrent"),
        ),
        figures: [figure("topThree", `${percent}%`)],
        howCalculated: t("method.buyers"),
        limitation: t("limit.terms"),
        evidence: sources([
          derived("buyer-concentration-summary", "buyer_concentration"),
          derived("customer-detail-summary", "customer_detail"),
        ]),
        blocked: [],
        ...next("buyers", "/owner/share"),
        mayReword: true,
      };
    }

    case "loan_payment": {
      const bps =
        action.annualRate === undefined
          ? application.terms.annualRateBps
          : Math.round(action.annualRate * 100);
      const term = action.termMonths ?? application.terms.termMonths;
      const emi = emiPaise(bps, term);
      const emiText = t("answers.emi", { rate: bps / 100, months: term, emi: exact(emi) });
      if (!can("debt_and_cash")) {
        // The payment needs only the proposed terms. The cash effect stays hidden.
        const refusal = blocked("debt_and_cash");
        return {
          ...refusal,
          answer: say(emiText, refusal.answer),
          figures: [figure("emi", exact(emi))],
        };
      }
      const { value } = replayLoan(source, bps, term);
      const { weakest } = value;
      const coverage = value.coverage === null ? null : value.coverage.toFixed(2);
      const left = obligations(source).value.closingDebtPaise;
      return {
        answer: say(
          emiText,
          t("answers.replay", {
            month: monthName(weakest.month),
            recorded: short(weakest.recordedPaise),
            adjusted: short(weakest.adjustedPaise),
          }),
          coverage !== null && t("answers.coverage", { coverage, left: short(left) }),
        ),
        figures: [
          figure("emi", exact(emi)),
          figure("tight", exact(weakest.adjustedPaise), { month: monthName(weakest.month) }),
          ...(coverage ? [figure("coverage", `₹${coverage}`)] : []),
          figure("loanLeft", exact(left)),
        ],
        howCalculated: t("method.emi"),
        limitation: t("limit.replay"),
        evidence: sources([
          derived("loan-replay-summary", "debt_and_cash"),
          derived("debt-and-cash-summary", "debt_and_cash"),
        ]),
        blocked: [],
        ...next("loan", "/owner/loan"),
        mayReword: true,
      };
    }

    case "debt_and_cash": {
      if (!can("debt_and_cash")) {
        return blocked("debt_and_cash");
      }
      const debt = obligations(source).value;
      const cash = cashFlow(source).value;
      return {
        answer: say(
          t("answers.debt", {
            left: short(debt.closingDebtPaise),
            principal: short(debt.principalPaidPaise),
            interest: short(debt.interestPaidPaise),
            suppliers: short(debt.supplierClosingPaise),
          }),
          t("answers.cash", { cash: short(cash.closingPaise), date: date(cutoff) }),
          cash.negativeDays > 0 &&
            t("answers.cashLow", {
              days: cash.negativeDays,
              low: short(cash.lowest.closingPaise),
              lowDate: date(cash.lowest.date),
            }),
        ),
        figures: [
          figure("loanLeft", exact(debt.closingDebtPaise)),
          figure("suppliers", exact(debt.supplierClosingPaise)),
          figure("cash", exact(cash.closingPaise)),
          figure("low", exact(cash.lowest.closingPaise)),
        ],
        howCalculated: t("method.debt"),
        limitation: t("limit.bank"),
        evidence: sources([derived("debt-and-cash-summary", "debt_and_cash")]),
        blocked: [],
        ...next("loan", "/owner/loan"),
        mayReword: true,
      };
    }

    case "sharing_status": {
      const granted = resolveEffectiveLenderCategories(application.grantedCategories);
      const hidden = DISCLOSURE_CATEGORIES.filter((c) => !granted.includes(c));
      return {
        ...fixed(
          say(
            granted.length === 0
              ? t("answers.shareNone")
              : t("answers.shareSome", { list: names(granted) }),
            granted.length > 0 && hidden.length > 0 && t("answers.shareHidden", { list: names(hidden) }),
            isOwner && t("answers.shareAdvice"),
          ),
        ),
        howCalculated: t("method.sharing"),
        ...next("share", "/owner/share"),
      };
    }

    case "missing_evidence": {
      const hidden = DISCLOSURE_CATEGORIES.filter((c) => !shared[c]);
      return {
        ...fixed(
          say(
            t(isOwner ? "answers.missingOwner" : "answers.missingLender", { date: date(cutoff) }),
            !isOwner && hidden.length > 0 && t("answers.shareHidden", { list: names(hidden) }),
          ),
        ),
        howCalculated: t("method.missing"),
        ...next("application", "/owner/application"),
      };
    }

    case "clarify":
      return fixed(t("answers.clarify"));
    case "unsupported":
      return fixed(t("answers.unsupported"));
  }
}
