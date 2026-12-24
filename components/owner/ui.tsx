import { useLocale } from "next-intl";
import type { ReactNode } from "react";
import { formatCompactInrFromPaise, formatInrFromPaise } from "@/lib/format";
import { resolveLocale } from "@/lib/i18n/config";

export const CARD =
  "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6";

export const LINK =
  "inline-flex min-h-11 items-center text-sm font-medium text-brand-700 underline underline-offset-4 hover:text-brand-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600";

/** Lakh and crore first, because that is how the owner talks. Exact rupees below. */
export function Money({ paise }: { readonly paise: number }) {
  const short = formatCompactInrFromPaise(paise, resolveLocale(useLocale()));
  const exact = formatInrFromPaise(paise);
  return (
    <span translate="no" className="tabular-nums">
      {short}
      {short === exact ? null : (
        <span className="block text-xs font-normal tracking-normal text-slate-500">{exact}</span>
      )}
    </span>
  );
}

export function Row({
  label,
  children,
}: {
  readonly label: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2.5">
      <dt className="text-sm text-slate-600">{label}</dt>
      <dd className="ml-auto text-right text-sm font-medium text-slate-950">
        {children}
      </dd>
    </div>
  );
}

export function Notice({
  tone,
  children,
}: {
  readonly tone: "info" | "warning" | "error" | "success";
  readonly children: ReactNode;
}) {
  const style = {
    info: "border-slate-200 bg-slate-100 text-slate-800",
    warning: "border-amber-300 bg-amber-50 text-amber-950",
    error: "border-rose-300 bg-rose-50 text-rose-950",
    success: "border-emerald-300 bg-emerald-50 text-emerald-950",
  }[tone];
  return (
    <div
      role={tone === "error" ? "alert" : tone === "success" ? "status" : undefined}
      className={`rounded-lg border p-3 text-sm leading-6 ${style}`}
    >
      {children}
    </div>
  );
}
