"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { APP_ROUTES } from "@/components/shared";
import { CHART_COLORS, MonthChart, type MonthLabel } from "./month-chart";
import { CARD, LINK, Money } from "./ui";

/** Sales and cash side by side in time, one at a time so neither axis misleads. */
export function HomeCharts({
  months,
  salesPaise,
  cashPaise,
}: {
  readonly months: readonly MonthLabel[];
  readonly salesPaise: readonly number[];
  readonly cashPaise: readonly number[];
}) {
  const t = useTranslations("owner.home");
  const tLoan = useTranslations("owner.loan");
  const tSales = useTranslations("owner.sales");
  const [view, setView] = useState<"sales" | "cash">("sales");
  const [selected, setSelected] = useState(months.length - 1);
  const values = view === "sales" ? salesPaise : cashPaise;

  return (
    <section aria-labelledby="trend-heading" className={CARD}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="trend-heading" className="text-base font-semibold text-slate-950">
          {t("trends")}
        </h2>
        <div role="group" aria-labelledby="trend-heading" className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
          {(["sales", "cash"] as const).map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={view === key}
              onClick={() => setView(key)}
              className={`min-h-11 rounded-md px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-brand-600 ${
                view === key ? "bg-white text-brand-800 shadow-xs" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {t(key === "sales" ? "tabSales" : "tabCash")}
            </button>
          ))}
        </div>
      </div>
      <p role="status" className="mt-3 text-xl font-semibold text-slate-950">
        <span className="block text-sm font-normal text-slate-600">{months[selected]?.long}</span>
        <Money paise={values[selected] ?? 0} />
      </p>
      <div className="mt-2">
        <MonthChart
          label={view === "sales" ? tSales("chart") : tLoan("chart")}
          mode={view === "sales" ? "bar" : "line"}
          months={months}
          series={[{ name: t(view === "sales" ? "tabSales" : "tabCash"), color: CHART_COLORS.first, values }]}
          selected={selected}
          onSelect={setSelected}
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <p className="text-xs text-slate-600">{t("tapMonth")}</p>
        <Link href={view === "sales" ? APP_ROUTES.owner.sales : APP_ROUTES.owner.loan} className={LINK}>
          {t(view === "sales" ? "salesAction" : "loanAction")}
        </Link>
      </div>
    </section>
  );
}
