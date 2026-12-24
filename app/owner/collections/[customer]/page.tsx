import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { CopyText } from "@/components/owner/copy-text";
import { CaseProblem, OwnerPage } from "@/components/owner/owner-page";
import { CARD, LINK, Row } from "@/components/owner/ui";
import { CurrencyAmount, FormattedDate, SourceIdentifier } from "@/components/shared";
import type { InvoiceRecord } from "@/lib/contracts";
import { formatInrFromPaise, formatIsoDate } from "@/lib/format";
import { resolveLocale } from "@/lib/i18n/config";
import {
  billHref,
  type CollectionSort,
  customerRows,
  listHref,
  readSort,
} from "@/lib/server/collections";
import { loadOwnerCase, requireOwnerPage } from "@/lib/server/owner-page";

async function BillLink({
  bill,
  sort,
  priority,
}: {
  readonly bill: InvoiceRecord;
  readonly sort: CollectionSort;
  readonly priority: boolean;
}) {
  const t = await getTranslations("owner.collections");
  const open = bill.outstandingPaise > 0;
  return (
    <li>
      <Link
        href={billHref(bill.invoiceId, sort)}
        className="block py-3 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
      >
        <span className="flex flex-wrap items-center justify-between gap-2">
          <SourceIdentifier value={bill.invoiceId} />
          <span className="text-sm font-medium text-slate-950">
            <CurrencyAmount paise={open ? bill.outstandingPaise : bill.grossPaise} />
          </span>
        </span>
        <span className="mt-1 flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600">
          <span>
            <FormattedDate isoDate={bill.issuedOn} />
            {open ? ` · ${t("age", { days: bill.ageDaysAtCutoff })}` : ` · ${t("statePaid")}`}
          </span>
          {priority ? (
            <span className="rounded-md border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-950">
              {t("over60")}
            </span>
          ) : null}
        </span>
      </Link>
    </li>
  );
}

export default async function CustomerPage({
  params,
  searchParams,
}: {
  params: Promise<{ customer: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireOwnerPage();
  const sort = readSort((await searchParams).sort);
  const loaded = await loadOwnerCase();
  const t = await getTranslations("owner.collections");
  const locale = resolveLocale(await getLocale());

  if (typeof loaded === "string") {
    return (
      <OwnerPage title={t("title")}>
        <CaseProblem reason={loaded} />
      </OwnerPage>
    );
  }

  const encoded = (await params).customer;
  const row = customerRows(loaded).find(
    ({ name }) => name === encoded || encodeURIComponent(name) === encoded,
  );
  if (!row) {
    notFound();
  }
  const { snapshot } = loaded;
  const bills = snapshot.invoices
    .filter((bill) => bill.customerName === row.name)
    .sort((a, b) => a.issuedOn.localeCompare(b.issuedOn));
  const open = bills.filter((bill) => bill.outstandingPaise > 0);
  const paid = bills.filter((bill) => bill.outstandingPaise === 0).reverse();
  const isPriority = (bill: InvoiceRecord) =>
    row.priorityInvoiceIds.includes(bill.invoiceId);
  // Remind about the older bills first. Otherwise list everything still open.
  const remind = row.priorityInvoiceIds.length > 0 ? open.filter(isPriority) : open;
  const cutoff = formatIsoDate(snapshot.reportingPeriod.cutoffDate, locale);

  return (
    <OwnerPage title={<span translate="no">{row.name}</span>}>
      <Link href={listHref(sort, row.name)} className={LINK}>
        ← {t("back")}
      </Link>
      <section className={CARD}>
        <dl className="divide-y divide-slate-100">
          <Row label={t("balance")}>
            <CurrencyAmount paise={row.outstandingPaise} />
          </Row>
          <Row label={t("older")}>
            <CurrencyAmount paise={row.over60Paise} />
            <span className="block text-xs font-normal text-slate-600">
              {t("bills", { count: row.priorityInvoiceIds.length })}
            </span>
          </Row>
          <Row label={t("usual")}>
            {row.medianPaidDays === null
              ? t("noHistory")
              : (await getTranslations("owner.record"))("daysValue", { days: row.medianPaidDays })}
          </Row>
        </dl>
        {row.medianPaidDays === null ? null : (
          <p className="mt-1 text-xs leading-5 text-slate-600">{t("usualNote")}</p>
        )}
      </section>

      <section aria-labelledby="open-heading" className={CARD}>
        <h2 id="open-heading" className="text-base font-semibold text-slate-900">
          {t("openBills")}
        </h2>
        {open.length === 0 ? (
          <p className="mt-1 text-sm leading-6 text-slate-700">{t("noOpen")}</p>
        ) : (
          <ul className="mt-1 divide-y divide-slate-100">
            {open.map((bill) => (
              <BillLink key={bill.invoiceId} bill={bill} sort={sort} priority={isPriority(bill)} />
            ))}
          </ul>
        )}
        {paid.length > 0 ? (
          <details className="mt-2 border-t border-slate-200">
            <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium text-slate-900 underline underline-offset-4">
              {t("paidBills", { count: paid.length })}
            </summary>
            <ul className="divide-y divide-slate-100">
              {paid.map((bill) => (
                <BillLink key={bill.invoiceId} bill={bill} sort={sort} priority={false} />
              ))}
            </ul>
          </details>
        ) : null}
      </section>

      {remind.length > 0 ? (
        <section className={CARD}>
          <CopyText
            key={locale}
            label={t("reminder")}
            hint={t("reminderHint", { date: cutoff })}
            message={t("reminderText", {
              customer: row.name,
              date: cutoff,
              business: snapshot.businessName,
              bills: remind
                .map((bill) =>
                  [
                    bill.invoiceId,
                    formatIsoDate(bill.issuedOn, locale),
                    formatInrFromPaise(bill.outstandingPaise),
                  ].join(" · "),
                )
                .join("\n"),
              total: formatInrFromPaise(
                remind.reduce((sum, bill) => sum + bill.outstandingPaise, 0),
              ),
            })}
          />
        </section>
      ) : null}
    </OwnerPage>
  );
}
