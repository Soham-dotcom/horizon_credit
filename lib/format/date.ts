import {
  IsoDateSchema,
  MonthKeySchema,
  type ReportingPeriod,
  ReportingPeriodSchema,
} from "@/lib/contracts";
import { type AppLocale, LOCALE_METADATA } from "@/lib/i18n/config";

export type DateDisplayStyle = "medium" | "long";

function parseIsoDateToUtc(isoDate: string): Date {
  const valid = IsoDateSchema.parse(isoDate);
  const [yearStr, monthStr, dayStr] = valid.split("-");
  return new Date(
    Date.UTC(Number(yearStr), Number(monthStr) - 1, Number(dayStr)),
  );
}

function parseMonthKeyToUtc(monthKey: string): Date {
  const valid = MonthKeySchema.parse(monthKey);
  const [yearStr, monthStr] = valid.split("-");
  return new Date(Date.UTC(Number(yearStr), Number(monthStr) - 1, 1));
}

/**
 * Formats a strict `YYYY-MM-DD` date in UTC using Western Arabic digits (`latn`)
 * so calendar days never drift across timezones and numerals remain consistent
 * across English, Hindi, and Marathi.
 */
export function formatIsoDate(
  isoDate: string,
  locale: AppLocale = "en",
  style: DateDisplayStyle = "medium",
): string {
  const date = parseIsoDateToUtc(isoDate);
  const intlTag = `${LOCALE_METADATA[locale].intlLocale}-u-nu-latn`;
  return new Intl.DateTimeFormat(intlTag, {
    day: "numeric",
    month: style === "long" ? "long" : "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

/**
 * Formats a strict `YYYY-MM` period key in UTC (e.g. `Dec 2025`, `दिसंबर 2025`, `डिसेंबर 2025`).
 */
export function formatMonthKey(
  monthKey: string,
  locale: AppLocale = "en",
  style: DateDisplayStyle = "long",
): string {
  const date = parseMonthKeyToUtc(monthKey);
  const intlTag = `${LOCALE_METADATA[locale].intlLocale}-u-nu-latn`;
  return new Intl.DateTimeFormat(intlTag, {
    month: style === "long" ? "long" : "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

/** Date and time of a recorded action, always in Indian time. */
export function formatTimestamp(
  timestamp: string,
  locale: AppLocale = "en",
): string {
  const intlTag = `${LOCALE_METADATA[locale].intlLocale}-u-nu-latn`;
  return new Intl.DateTimeFormat(intlTag, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(new Date(timestamp));
}

export function formatReportingPeriod(
  period: ReportingPeriod,
  locale: AppLocale = "en",
): string {
  const valid = ReportingPeriodSchema.parse(period);
  const start = formatIsoDate(valid.startDate, locale, "medium");
  const end = formatIsoDate(valid.endDate, locale, "medium");
  return `${start} – ${end}`;
}
