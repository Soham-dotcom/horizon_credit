import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { CaseProblem, OwnerPage } from "@/components/owner/owner-page";
import { CARD, LINK, Notice, Row } from "@/components/owner/ui";
import { APP_ROUTES, CurrencyAmount } from "@/components/shared";
import type { LoadedCase } from "@/lib/case/load";
import {
  formatInrFromPaise,
  formatIsoDate,
  formatReportingPeriod,
  formatTimestamp,
} from "@/lib/format";
import { resolveLocale } from "@/lib/i18n/config";
import { billHref, customerHref, customerRows } from "@/lib/server/collections";
import {
  loadOwnerApplication,
  loadOwnerCase,
  requireOwnerPage,
} from "@/lib/server/owner-page";

/** Shared example from WORK-SPLIT.md §4: December sale, January cash. */
const TRACED_BILL = "SGP/2512/0001";

const PRIMARY_LINK =
  "mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 sm:w-auto";

async function Figures({ loaded }: { readonly loaded: LoadedCase }) {
  const t = await getTranslations("owner.home");
  const locale = resolveLocale(await getLocale());
  const { snapshot, preparedAt } = loaded;
  const rows = customerRows(loaded);
  const [first] = rows;
  const cutoff = formatIsoDate(snapshot.reportingPeriod.cutoffDate, locale);
  const closingCash = snapshot.monthlyCash.at(-1);
  const lowest = snapshot.monthlyCash.reduce<{ paise: number; date: string } | null>(
    (low, m) =>
      m.lowestDailyCashPaise !== undefined &&
      m.lowestDailyCashDate !== undefined &&
      m.lowestDailyCashPaise < (low?.paise ?? 0)
        ? { paise: m.lowestDailyCashPaise, date: m.lowestDailyCashDate }
        : low,
    null,
  );

  return (
    <>
      {first && first.priorityInvoiceIds.length > 0 ? (
        <section aria-labelledby="first-heading" className={`${CARD} border-slate-900`}>
          <p className="text-sm font-medium text-slate-600">{t("first")}</p>
          <h2 id="first-heading" className="mt-1 text-lg font-semibold text-slate-950">
            {t("review", {
              count: first.priorityInvoiceIds.length,
              customer: first.name,
            })}
          </h2>
          <p className="mt-1 text-sm leading-6 text-slate-700">
            {t("reviewWhy", { amount: formatInrFromPaise(first.over60Paise) })}
          </p>
          <Link href={customerHref(first.name, "priority")} className={PRIMARY_LINK}>
            {t("reviewAction")}
          </Link>
        </section>
      ) : null}

      <section aria-labelledby="collect-heading" className={CARD}>
        <h2 id="collect-heading" className="text-sm font-medium text-slate-600">
          {t("collect")}
        </h2>
        <p className="mt-1 text-2xl font-semibold text-slate-950">
          <CurrencyAmount paise={rows.reduce((sum, r) => sum + r.outstandingPaise, 0)} />
        </p>
        <p className="text-sm text-slate-600">
          {t("collectNote", { count: rows.reduce((sum, r) => sum + r.openCount, 0) })}
        </p>
        <Link href={APP_ROUTES.owner.collections} className={LINK}>
          {t("seeAll")}
        </Link>
      </section>

      <section className={CARD}>
        <dl className="divide-y divide-slate-100">
          {closingCash ? (
            <Row
              label={
                <>
                  {t("cash")}
                  <span className="block text-xs">{t("cashNote", { date: cutoff })}</span>
                </>
              }
            >
              <CurrencyAmount paise={closingCash.closingCashPaise} />
            </Row>
          ) : null}
          <Row label={t("loan")}>
            <CurrencyAmount paise={snapshot.debt.closingPrincipalPaise} />
          </Row>
          <Row
            label={
              <>
                {t("suppliers")}
                <span className="block text-xs">{t("suppliersNote")}</span>
              </>
            }
          >
            <CurrencyAmount paise={snapshot.debt.supplierPayablesPaise} />
          </Row>
          <Row
            label={
              <>
                {t("sales")}
                <span className="block text-xs">{t("salesNote")}</span>
              </>
            }
          >
            <CurrencyAmount
              paise={snapshot.monthlySales.reduce((sum, m) => sum + m.netSalesPaise, 0)}
            />
          </Row>
        </dl>
        <Link href={APP_ROUTES.owner.sales} className={LINK}>
          {t("salesAction")}
        </Link>
        {lowest ? (
          <div className="mt-3">
            <Notice tone="warning">
              {t("cashLow", {
                // A word joiner keeps the minus sign on the same line as the amount.
                amount: formatInrFromPaise(lowest.paise).replace("₹", "\u2060₹"),
                date: formatIsoDate(lowest.date, locale),
              })}
            </Notice>
          </div>
        ) : null}
      </section>

      {snapshot.invoices.some((i) => i.invoiceId === TRACED_BILL) ? (
        <Link href={billHref(TRACED_BILL, "priority")} className={LINK}>
          {t("trace")}
        </Link>
      ) : null}
      <p className="text-xs leading-5 text-slate-600">
        {t("period", {
          period: formatReportingPeriod(snapshot.reportingPeriod, locale),
          date: formatTimestamp(preparedAt, locale),
        })}
      </p>
    </>
  );
}

export default async function OwnerHomePage() {
  const viewer = await requireOwnerPage();
  const [loaded, application] = await Promise.all([
    loadOwnerCase(),
    loadOwnerApplication(viewer),
  ]);
  const t = await getTranslations("owner");
  const pendingCount = application?.pendingRequests.length ?? 0;

  return (
    <OwnerPage
      title={typeof loaded === "string" ? t("home.title") : loaded.snapshot.businessName}
    >
      {pendingCount > 0 ? (
        <Link
          href={APP_ROUTES.owner.application}
          className="flex min-h-11 flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm font-medium text-amber-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
        >
          {t("pendingBanner", { count: pendingCount })}
          <span className="underline">{t("pendingAction")}</span>
        </Link>
      ) : null}

      {typeof loaded === "string" ? (
        <CaseProblem reason={loaded} />
      ) : (
        <Figures loaded={loaded} />
      )}

      {application ? (
        <section aria-labelledby="application-heading" className={CARD}>
          <h2 id="application-heading" className="text-sm font-medium text-slate-600">
            {t("home.application")}
          </h2>
          <p className="mt-1 text-base font-semibold text-slate-950">
            {t(`application.status.${application.status}`)}
          </p>
          <p className="text-sm leading-6 text-slate-700">
            {t(`application.next.${application.status}`)}
          </p>
          <div className="flex flex-wrap gap-x-6">
            <Link href={APP_ROUTES.owner.application} className={LINK}>
              {t("home.applicationAction")}
            </Link>
            <Link href={APP_ROUTES.owner.loan} className={LINK}>
              {t("home.loanAction")}
            </Link>
          </div>
        </section>
      ) : null}
    </OwnerPage>
  );
}
