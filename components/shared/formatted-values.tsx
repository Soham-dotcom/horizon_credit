import { useLocale, useTranslations } from "next-intl";
import type { DisclosableValue, SignedPaise } from "@/lib/contracts";
import {
  type DateDisplayStyle,
  type FormatInrOptions,
  formatCompactInrFromPaise,
  formatInrFromPaise,
  formatIsoDate,
  formatMonthKey,
} from "@/lib/format";
import { type AppLocale, isSupportedLocale } from "@/lib/i18n/config";

export interface CurrencyAmountProps extends FormatInrOptions {
  readonly paise: SignedPaise;
  readonly compact?: boolean;
  readonly className?: string;
}

export function CurrencyAmount({
  paise,
  compact = false,
  fractionDigits = "auto",
  showPositiveSign = false,
  className = "",
}: CurrencyAmountProps) {
  const rawLocale = useLocale();
  const locale: AppLocale = isSupportedLocale(rawLocale) ? rawLocale : "en";
  const formatted = compact
    ? formatCompactInrFromPaise(paise, locale)
    : formatInrFromPaise(paise, { fractionDigits, showPositiveSign });

  return (
    <span translate="no" className={`tabular-nums ${className}`.trim()}>
      {formatted}
    </span>
  );
}

export interface DisclosableCurrencyProps extends FormatInrOptions {
  readonly field: DisclosableValue<SignedPaise>;
  readonly compact?: boolean;
  readonly className?: string;
}

/**
 * Renders `present` rupee values (including actual `₹0`) distinctly from
 * `withheld` ("Not shared"), `missing` ("Unavailable from this file"),
 * and `invalid` ("Invalid source value") per PROJECT-PLAN.md §6.
 */
export function DisclosableCurrency({
  field,
  compact = false,
  fractionDigits = "auto",
  showPositiveSign = false,
  className = "",
}: DisclosableCurrencyProps) {
  const t = useTranslations("common.values");

  if (field.status === "present") {
    return (
      <CurrencyAmount
        paise={field.value}
        compact={compact}
        fractionDigits={fractionDigits}
        showPositiveSign={showPositiveSign}
        className={className}
      />
    );
  }

  if (field.status === "withheld") {
    return (
      <span className="inline-flex items-center rounded-md border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-950">
        {t("withheld")}
      </span>
    );
  }

  if (field.status === "missing") {
    return (
      <span className="inline-flex items-center rounded-md border border-slate-300 bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
        {t("missing")}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center rounded-md border border-rose-300 bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-900">
      {t("invalid")}
    </span>
  );
}

export interface FormattedDateProps {
  readonly isoDate: string;
  readonly style?: DateDisplayStyle;
  readonly className?: string;
}

export function FormattedDate({
  isoDate,
  style = "medium",
  className = "",
}: FormattedDateProps) {
  const rawLocale = useLocale();
  const locale: AppLocale = isSupportedLocale(rawLocale) ? rawLocale : "en";

  return (
    <time dateTime={isoDate} className={`tabular-nums ${className}`.trim()}>
      {formatIsoDate(isoDate, locale, style)}
    </time>
  );
}

export interface FormattedMonthProps {
  readonly monthKey: string;
  readonly style?: DateDisplayStyle;
  readonly className?: string;
}

export function FormattedMonth({
  monthKey,
  style = "long",
  className = "",
}: FormattedMonthProps) {
  const rawLocale = useLocale();
  const locale: AppLocale = isSupportedLocale(rawLocale) ? rawLocale : "en";

  return (
    <time dateTime={monthKey} className={`tabular-nums ${className}`.trim()}>
      {formatMonthKey(monthKey, locale, style)}
    </time>
  );
}

export interface SourceIdentifierProps {
  readonly value: string;
  readonly className?: string;
}

/**
 * Preserves voucher, invoice, receipt, and ledger identifiers verbatim
 * across English, Hindi, and Marathi without browser auto-translation.
 */
export function SourceIdentifier({
  value,
  className = "",
}: SourceIdentifierProps) {
  return (
    <code
      translate="no"
      lang="en"
      className={`rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs font-medium text-slate-900 ${className}`.trim()}
    >
      {value}
    </code>
  );
}
