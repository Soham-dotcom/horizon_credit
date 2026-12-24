import type { MonthLabel } from "@/components/owner/month-chart";
import { formatMonthKey } from "@/lib/format";
import { type AppLocale, LOCALE_METADATA } from "@/lib/i18n/config";

export function monthLabel(month: string, locale: AppLocale): MonthLabel {
  return {
    key: month,
    short: new Intl.DateTimeFormat(LOCALE_METADATA[locale].intlLocale, {
      month: "short",
      timeZone: "UTC",
    }).format(new Date(`${month}-01T00:00:00Z`)),
    long: formatMonthKey(month, locale),
  };
}
