"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { CurrencyAmount, SourceIdentifier } from "@/components/shared";
import { CHART_COLORS, MonthChart, type MonthLabel, MonthTable } from "./month-chart";
import { CARD, Row } from "./ui";

export interface SalesMonth {
  readonly label: MonthLabel;
  readonly salesPaise: number;
  /** Null for the first month, which has nothing before it. */
  readonly change: { readonly paise: number; readonly percent: string } | null;
  readonly movers: readonly { readonly name: string; readonly paise: number }[];
  readonly bills: readonly {
    readonly id: string;
    readonly href: string;
    readonly customer: string;
    readonly paise: number;
  }[];
}

const SUMMARY =
  "flex min-h-11 cursor-pointer items-center text-sm font-medium text-slate-900 underline underline-offset-4";

export function SalesExplorer({
  months,
  initial,
}: {
  readonly months: readonly SalesMonth[];
  readonly initial: number;
}) {
  const t = useTranslations("owner.sales");
  const [selected, setSelected] = useState(initial);
  const month = months[selected];
  if (!month) {
    return null;
  }
  const labels = months.map((m) => m.label);
  const series = [
    { name: t("title"), color: CHART_COLORS.first, values: months.map((m) => m.salesPaise) },
  ];
  const mover = (m: SalesMonth["movers"][number]) => (
    <Row key={m.name} label={<span translate="no">{m.name}</span>}>
      <CurrencyAmount paise={m.paise} showPositiveSign />
    </Row>
  );

  return (
    <section className={CARD}>
      <MonthChart
        label={t("chart")}
        mode="bar"
        months={labels}
        series={series}
        selected={selected}
        onSelect={setSelected}
      />
      <p className="mt-2 text-xs text-slate-600">{t("pick")}</p>
      <div className="mt-2 rounded-lg bg-slate-50 px-3 py-1">
        <div role="status">
          <p className="pt-2 text-sm font-semibold text-slate-900">{month.label.long}</p>
          <dl className="divide-y divide-slate-200">
            <Row label={t("title")}>
              <CurrencyAmount paise={month.salesPaise} />
            </Row>
            {month.change ? (
              <Row label={t("change", { month: months[selected - 1]?.label.long ?? "" })}>
                <CurrencyAmount paise={month.change.paise} showPositiveSign />
                <span className="block text-xs font-normal text-slate-600">
                  {month.change.percent}
                </span>
              </Row>
            ) : null}
          </dl>
          {month.change ? null : (
            <p className="pb-2 text-sm leading-6 text-slate-700">{t("first")}</p>
          )}
        </div>
        {month.movers.length > 0 ? (
          <>
            <h3 className="mt-2 text-sm font-semibold text-slate-900">{t("movers")}</h3>
            <dl className="divide-y divide-slate-200">{month.movers.slice(0, 3).map(mover)}</dl>
            {month.movers.length > 3 ? (
              <details>
                <summary className={SUMMARY}>{t("allMovers")}</summary>
                <dl className="divide-y divide-slate-200">{month.movers.slice(3).map(mover)}</dl>
              </details>
            ) : null}
          </>
        ) : null}
        <details key={month.label.key}>
          <summary className={SUMMARY}>{t("bills", { count: month.bills.length })}</summary>
          <ul className="divide-y divide-slate-200">
            {month.bills.map((bill) => (
              <li key={bill.id}>
                <Link
                  href={bill.href}
                  className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2 text-sm focus-visible:outline-2 focus-visible:outline-slate-900"
                >
                  <SourceIdentifier value={bill.id} />
                  <CurrencyAmount paise={bill.paise} />
                  <span translate="no" className="w-full text-xs text-slate-600">
                    {bill.customer}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </details>
      </div>
      <MonthTable
        summary={t("table")}
        monthHeading={t("chart")}
        months={labels}
        series={series}
      />
    </section>
  );
}
