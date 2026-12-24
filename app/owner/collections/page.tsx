import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { CaseProblem, OwnerPage } from "@/components/owner/owner-page";
import { CARD, Notice, Row } from "@/components/owner/ui";
import { CurrencyAmount } from "@/components/shared";
import { formatInrFromPaise, formatIsoDate } from "@/lib/format";
import { resolveLocale } from "@/lib/i18n/config";
import {
  COLLECTION_SORTS,
  customerHref,
  type CustomerRow,
  customerRows,
  listHref,
  readSort,
} from "@/lib/server/collections";
import { loadOwnerCase, requireOwnerPage } from "@/lib/server/owner-page";

const total = (rows: CustomerRow[], value: (row: CustomerRow) => number) =>
  rows.reduce((sum, row) => sum + value(row), 0);

export default async function CollectionsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireOwnerPage();
  const sort = readSort((await searchParams).sort);
  const loaded = await loadOwnerCase();
  const t = await getTranslations("owner.collections");
  const locale = resolveLocale(await getLocale());

  if (typeof loaded === "string") {
    return (
      <OwnerPage title={t("title")} subtitle={t("subtitle")}>
        <CaseProblem reason={loaded} />
      </OwnerPage>
    );
  }

  const rows = customerRows(loaded, sort);
  const [top] = customerRows(loaded);
  const [largest] = customerRows(loaded, "largest");
  const [oldest] = customerRows(loaded, "oldest");
  const distinct =
    top && largest && oldest && new Set([top.name, largest.name, oldest.name]).size === 3;

  return (
    <OwnerPage title={t("title")} subtitle={t("subtitle")}>
      <section className={CARD}>
        <dl className="divide-y divide-slate-100">
          <Row label={t("total")}>
            <CurrencyAmount paise={total(rows, (r) => r.outstandingPaise)} />
            <span className="block text-xs font-normal text-slate-600">
              {t("bills", { count: total(rows, (r) => r.openCount) })}
            </span>
          </Row>
          <Row label={t("older")}>
            <CurrencyAmount paise={total(rows, (r) => r.over60Paise)} />
            <span className="block text-xs font-normal text-slate-600">
              {t("bills", { count: total(rows, (r) => r.priorityInvoiceIds.length) })}
            </span>
          </Row>
        </dl>
      </section>

      <section aria-labelledby="customers-heading" className="space-y-3">
        <h2 id="customers-heading" className="text-base font-semibold text-slate-900">
          {t("customers")}
        </h2>
        <nav aria-label={t("sortLabel")} className="grid grid-cols-3 gap-1 rounded-lg bg-slate-200/70 p-1">
          {COLLECTION_SORTS.map((option) => (
            <Link
              key={option}
              href={listHref(option)}
              replace
              scroll={false}
              aria-current={option === sort ? "true" : undefined}
              className={`flex min-h-11 items-center justify-center rounded-md px-2 py-1 text-center text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 ${
                option === sort
                  ? "bg-white text-slate-950 shadow-xs"
                  : "text-slate-700 hover:text-slate-950"
              }`}
            >
              {t(`sort.${option}`)}
            </Link>
          ))}
        </nav>
        <p className="text-sm leading-6 text-slate-700">{t(`rule.${sort}`)}</p>
        {sort === "priority" && distinct ? (
          <details className="text-sm leading-6 text-slate-700">
            <summary className="flex min-h-11 cursor-pointer items-center font-medium text-slate-900 underline underline-offset-4">
              {t("whyTitle")}
            </summary>
            <p>
              {t("why", {
                top: top.name,
                older: formatInrFromPaise(top.over60Paise),
                largest: largest.name,
                total: formatInrFromPaise(largest.outstandingPaise),
                largestOlder: formatInrFromPaise(largest.over60Paise),
                oldest: oldest.name,
                days: oldest.oldestDays ?? 0,
              })}
            </p>
          </details>
        ) : null}

        <ol className="space-y-3">
          {rows.map((row) => (
            <li key={row.name} id={encodeURIComponent(row.name)} className="scroll-mt-4">
              <Link
                href={customerHref(row.name, sort)}
                className="block rounded-xl border border-slate-200 bg-white p-4 shadow-2xs hover:border-slate-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
              >
                <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <span translate="no" className="text-sm font-semibold text-slate-950">
                    {row.name}
                  </span>
                  <span className="ml-auto text-sm font-semibold text-slate-950">
                    {row.openCount === 0 ? t("clear") : <CurrencyAmount paise={row.outstandingPaise} />}
                  </span>
                </span>
                {row.oldestOpenDate !== null && row.oldestDays !== null ? (
                  <span className="mt-1.5 block space-y-0.5 text-sm text-slate-600">
                    <span className={`flex justify-between gap-3 ${row.over60Paise > 0 ? "font-medium text-amber-900" : ""}`}>
                      <span>{t("olderShort")}</span>
                      <CurrencyAmount paise={row.over60Paise} />
                    </span>
                    <span className="flex justify-between gap-3">
                      <span>{t("oldestOpen")}</span>
                      <span className="text-right">
                        {formatIsoDate(row.oldestOpenDate, locale)} · {t("age", { days: row.oldestDays })}
                      </span>
                    </span>
                  </span>
                ) : null}
              </Link>
            </li>
          ))}
        </ol>
        <Notice tone="info">{t("noTerms")}</Notice>
      </section>
    </OwnerPage>
  );
}
