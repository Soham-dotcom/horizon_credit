import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { CaseProblem, OwnerPage } from "@/components/owner/owner-page";
import { CARD, LINK, Notice, Row } from "@/components/owner/ui";
import { CurrencyAmount, FormattedDate, SourceIdentifier } from "@/components/shared";
import { isoDateToMonthKey } from "@/lib/contracts";
import { formatIsoDate, formatMonthKey } from "@/lib/format";
import { resolveLocale } from "@/lib/i18n/config";
import { customerHref, customerRows, readSort } from "@/lib/server/collections";
import { loadOwnerCase, requireOwnerPage } from "@/lib/server/owner-page";

export default async function BillPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireOwnerPage();
  const query = await searchParams;
  const loaded = await loadOwnerCase();
  const t = await getTranslations("owner.collections");
  const tRecord = await getTranslations("owner.record");
  const locale = resolveLocale(await getLocale());

  if (typeof loaded === "string") {
    return (
      <OwnerPage title={t("billTitle")}>
        <CaseProblem reason={loaded} />
      </OwnerPage>
    );
  }

  const { snapshot } = loaded;
  const bill = snapshot.invoices.find((i) => i.invoiceId === query.id);
  if (!bill) {
    notFound();
  }
  const open = bill.outstandingPaise > 0;
  const priority = customerRows(loaded).some((row) =>
    row.priorityInvoiceIds.includes(bill.invoiceId),
  );
  const month = (date: string) => formatMonthKey(isoDateToMonthKey(date), locale);

  return (
    <OwnerPage
      title={
        <>
          {t("billTitle")} <span translate="no">{bill.invoiceId}</span>
        </>
      }
      subtitle={open ? t("stateOpen") : t("statePaid")}
    >
      <Link href={customerHref(bill.customerName, readSort(query.sort))} className={LINK}>
        ← {t("backCustomer", { customer: bill.customerName })}
      </Link>
      <section className={CARD}>
        <dl className="divide-y divide-slate-100">
          <Row label={tRecord("customer")}>
            <span translate="no">{bill.customerName}</span>
          </Row>
          <Row label={tRecord("issued")}>
            <FormattedDate isoDate={bill.issuedOn} />
          </Row>
          <Row label={tRecord("sale", { month: month(bill.issuedOn) })}>
            <CurrencyAmount paise={bill.netSalesPaise} />
          </Row>
          <Row label={tRecord("gross")}>
            <CurrencyAmount paise={bill.grossPaise} />
          </Row>
          {bill.allocations.map((receipt) => (
            <div key={receipt.receiptId} className="divide-y divide-slate-100">
              <Row label={tRecord("receipt")}>
                <SourceIdentifier value={receipt.receiptId} />
              </Row>
              <Row label={tRecord("received")}>
                <FormattedDate isoDate={receipt.allocatedOn} />
              </Row>
              <Row label={tRecord("cash", { month: month(receipt.allocatedOn) })}>
                <CurrencyAmount paise={receipt.amountPaise} />
              </Row>
            </div>
          ))}
          <Row label={tRecord("balance")}>
            <CurrencyAmount paise={bill.outstandingPaise} />
          </Row>
          {open ? (
            <Row
              label={t("ageLabel", {
                date: formatIsoDate(snapshot.reportingPeriod.cutoffDate, locale),
              })}
            >
              {tRecord("daysValue", { days: bill.ageDaysAtCutoff })}
            </Row>
          ) : bill.settlementDays !== null ? (
            <Row label={tRecord("days")}>
              {tRecord("daysValue", { days: bill.settlementDays })}
            </Row>
          ) : null}
        </dl>
        <div className="mt-3 space-y-3 text-sm leading-6 text-slate-700">
          {bill.allocations.length === 0 ? <p>{t("noPayments")}</p> : null}
          {open ? (
            <>
              <p>{t(priority ? "priorityYes" : "priorityNo")}</p>
              <p>{t("noTerms")}</p>
            </>
          ) : (
            <p>{t("timing")}</p>
          )}
          {bill.warnings.some((w) => w.code === "ONE_PAISA_ROUNDING") ? (
            <Notice tone="warning">{tRecord("rounding")}</Notice>
          ) : null}
        </div>
      </section>
    </OwnerPage>
  );
}
