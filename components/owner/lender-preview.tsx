"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import {
  CurrencyAmount,
  FormattedDate,
  FormattedMonth,
  SourceIdentifier,
} from "@/components/shared";
import {
  type AuthorizedCaseView,
  DISCLOSURE_CATEGORIES,
  type DisclosureCategory,
  type WarningCode,
} from "@/lib/contracts";
import { formatInrFromPaise } from "@/lib/format";
import { Row } from "./ui";

const LIST = "divide-y divide-slate-100";
const NAMED_CHECKS = [
  "ONE_PAISA_ROUNDING",
  "MISSING_PAYMENT_TERMS",
  "INCOMPLETE_OPENING_STATEMENT",
  "IDENTITY_MISMATCH",
] as const;

function ShowAll({ children }: { readonly children: ReactNode }) {
  const t = useTranslations("owner.preview");
  return (
    <details className="mt-1">
      <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium text-slate-900 underline underline-offset-4">
        {t("showAll")}
      </summary>
      <div className="max-h-80 overflow-y-auto">{children}</div>
    </details>
  );
}

/** Draws only what the server returned from the lender's own permission filter. */
export function LenderPreview({ view }: { readonly view: AuthorizedCaseView }) {
  const t = useTranslations("owner.preview");
  const tCategory = useTranslations("owner.categories");
  const s = view.sections;
  const checks = new Map<WarningCode, number>();
  for (const warning of view.warnings) {
    checks.set(warning.code, (checks.get(warning.code) ?? 0) + 1);
  }

  const content: Record<DisclosureCategory, ReactNode> = {
    monthly_sales: s.monthlySales.status === "present" && (
      <>
        <dl className={LIST}>
          <Row label={t("annual")}>
            <CurrencyAmount paise={s.monthlySales.value.annualNetSalesPaise} />
          </Row>
        </dl>
        {s.monthlySales.value.includesBuyerBreakdown ? (
          <p className="text-sm leading-6 text-slate-700">{t("byBuyer")}</p>
        ) : null}
        <ShowAll>
          <dl className={LIST}>
            {s.monthlySales.value.months.map((m) => (
              <div key={m.month}>
                <Row label={<FormattedMonth monthKey={m.month} />}>
                  <CurrencyAmount paise={m.netSalesPaise} />
                </Row>
                {Object.entries(m.customerSalesPaise ?? {}).map(([name, paise]) => (
                  <div key={name} className="flex justify-between gap-3 pb-1.5 pl-4 text-xs text-slate-600">
                    <span translate="no">{name}</span>
                    <CurrencyAmount paise={paise} />
                  </div>
                ))}
              </div>
            ))}
          </dl>
        </ShowAll>
      </>
    ),
    buyer_concentration: s.buyerConcentration.status === "present" && (
      <dl>
        <Row label={t("topThree")}>
          {s.buyerConcentration.value.topThreeShareBps === null
            ? t("unavailable")
            : `${(s.buyerConcentration.value.topThreeShareBps / 100).toFixed(2)}%`}
        </Row>
      </dl>
    ),
    unpaid_bills: s.unpaidBills.status === "present" && (
      <dl className={LIST}>
        <Row label={t("owed")}>
          <CurrencyAmount paise={s.unpaidBills.value.totalOutstandingPaise} />
          <span className="block text-xs font-normal text-slate-600">
            {t("bills", { count: s.unpaidBills.value.openInvoiceCount })}
          </span>
        </Row>
        {s.unpaidBills.value.ageBands.map((band) => (
          <Row key={band.band} label={t(`bands.${band.band}`)}>
            <CurrencyAmount paise={band.outstandingPaise} />
            <span className="block text-xs font-normal text-slate-600">
              {t("bills", { count: band.billCount })}
            </span>
          </Row>
        ))}
      </dl>
    ),
    customer_detail: s.customerDetail.status === "present" && (
      <ShowAll>
        <ul className={LIST}>
          {s.customerDetail.value.customers.map((c) => (
            <li key={c.customerId} className="py-2.5">
              <p translate="no" className="text-sm font-medium text-slate-950">
                {c.customerName}
              </p>
              <dl className="mt-1 space-y-1 text-xs text-slate-600">
                {[
                  [t("sales"), <CurrencyAmount key="s" paise={c.netSalesPaise} />],
                  [t("balance"), <CurrencyAmount key="b" paise={c.outstandingPaise} />],
                  [t("older"), <CurrencyAmount key="o" paise={c.olderThan60DaysPaise} />],
                  [t("oldest"), c.oldestOpenAgeDays === null ? t("none") : t("days", { days: c.oldestOpenAgeDays })],
                  [t("payDays"), c.medianSettlementDays === null ? t("unavailable") : t("days", { days: c.medianSettlementDays })],
                ].map(([label, value], index) => (
                  <div key={index} className="flex justify-between gap-3">
                    <dt>{label}</dt>
                    <dd className="text-right font-medium text-slate-900">{value}</dd>
                  </div>
                ))}
              </dl>
            </li>
          ))}
        </ul>
      </ShowAll>
    ),
    debt_and_cash: s.debtAndCash.status === "present" && (
      <>
        <dl className={LIST}>
          <Row label={t("loanLeft")}>
            <CurrencyAmount paise={s.debtAndCash.value.debt.closingPrincipalPaise} />
          </Row>
          <Row label={t("principalPaid")}>
            <CurrencyAmount paise={s.debtAndCash.value.debt.principalPaidPaise} />
          </Row>
          <Row label={t("interest")}>
            <CurrencyAmount paise={s.debtAndCash.value.debt.interestPaidPaise} />
          </Row>
          <Row label={t("suppliers")}>
            <CurrencyAmount paise={s.debtAndCash.value.debt.supplierPayablesPaise} />
          </Row>
          <Row label={t("cash")}>
            <CurrencyAmount paise={s.debtAndCash.value.closingCashPaise} />
          </Row>
        </dl>
        <p className="mt-2 text-sm text-slate-700">{t("monthlyCash")}</p>
        <ShowAll>
          <dl className={LIST}>
            {s.debtAndCash.value.monthlyCash.map((m) => (
              <Row key={m.month} label={<FormattedMonth monthKey={m.month} />}>
                <CurrencyAmount paise={m.closingCashPaise} />
                {m.lowestDailyCashPaise !== undefined ? (
                  <span className="block text-xs font-normal text-slate-600">
                    {t("lowest", {
                      amount: formatInrFromPaise(m.lowestDailyCashPaise),
                    })}
                  </span>
                ) : null}
              </Row>
            ))}
          </dl>
        </ShowAll>
      </>
    ),
    invoice_evidence: s.invoiceEvidence.status === "present" && (
      <>
        <p className="py-1 text-sm font-medium text-slate-950">
          {t("bills", { count: s.invoiceEvidence.value.invoices.length })}
        </p>
        <ShowAll>
          <ul className={LIST}>
            {s.invoiceEvidence.value.invoices.map((invoice) => (
              <li key={invoice.invoiceId} className="space-y-1 py-2.5 text-xs text-slate-600">
                <div className="flex flex-wrap justify-between gap-2">
                  <SourceIdentifier value={invoice.invoiceId} />
                  <FormattedDate isoDate={invoice.issuedOn} />
                </div>
                <p translate="no" className="text-slate-900">{invoice.customerName}</p>
                <p>
                  {t("billTotal")}: <CurrencyAmount paise={invoice.grossPaise} /> ·{" "}
                  {t("unpaid")}: <CurrencyAmount paise={invoice.outstandingPaise} />
                </p>
                {invoice.allocations.length > 0 ? (
                  <p>
                    {t("receipts")}:{" "}
                    {invoice.allocations.map((receipt) => (
                      <span key={receipt.receiptId} className="mr-2">
                        <SourceIdentifier value={receipt.receiptId} />{" "}
                        <FormattedDate isoDate={receipt.allocatedOn} />{" "}
                        <CurrencyAmount paise={receipt.amountPaise} />
                      </span>
                    ))}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </ShowAll>
      </>
    ),
  };

  return (
    <div className="space-y-3">
      <p className="text-sm leading-6 text-slate-700">{t("basics")}</p>
      <ul className="divide-y divide-slate-200 border-y border-slate-200">
        {DISCLOSURE_CATEGORIES.map((category) => (
          <li key={category} className="py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">
                {tCategory(`${category}.name`)}
              </h3>
              {content[category] ? null : (
                <span className="rounded-md border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-950">
                  {t("notShared")}
                </span>
              )}
            </div>
            {content[category] || null}
          </li>
        ))}
      </ul>
      {checks.size > 0 ? (
        <div className="text-sm text-slate-700">
          <p className="font-medium text-slate-900">{t("checks")}</p>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            {[...checks].map(([code, count]) => (
              <li key={code}>
                {t(`check.${NAMED_CHECKS.find((known) => known === code) ?? "OTHER"}`)}
                {count > 1 ? ` (${count})` : ""}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
