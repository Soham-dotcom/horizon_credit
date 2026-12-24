import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { CARD, Row } from "@/components/owner/ui";
import {
  APP_ROUTES,
  AppShell,
  CurrencyAmount,
  EmptyState,
  ErrorState,
  FormattedDate,
  OWNER_NAV_ITEMS,
  SourceIdentifier,
} from "@/components/shared";
import { CaseSnapshotError, loadCase } from "@/lib/case/load";
import { type CaseSnapshot, isoDateToMonthKey } from "@/lib/contracts";
import {
  formatIsoDate,
  formatMonthKey,
  formatReportingPeriod,
} from "@/lib/format";
import { resolveLocale } from "@/lib/i18n/config";
import { loadOwnerApplication, requireOwnerPage } from "@/lib/server/owner-page";

/** First agreed record between both workstreams (WORK-SPLIT.md §4). */
const FIRST_INVOICE_ID = "SGP/2512/0001";

async function loadOwnerSnapshot(): Promise<
  CaseSnapshot | CaseSnapshotError["reason"]
> {
  try {
    return (await loadCase()).snapshot;
  } catch (error) {
    if (error instanceof CaseSnapshotError) {
      return error.reason;
    }
    throw error;
  }
}

async function VerifiedRecord({ snapshot }: { readonly snapshot: CaseSnapshot }) {
  const t = await getTranslations("owner");
  const locale = resolveLocale(await getLocale());
  const { reportingPeriod, invoices } = snapshot;
  const invoice = invoices.find((i) => i.invoiceId === FIRST_INVOICE_ID);
  const openInvoices = invoices.filter((i) => i.outstandingPaise > 0);
  const month = (date: string) =>
    formatMonthKey(isoDateToMonthKey(date), locale);

  return (
    <>
      <section aria-labelledby="totals-heading" className={CARD}>
        <h2 id="totals-heading" className="text-base font-semibold text-slate-900">
          {t("totals.heading")}
        </h2>
        <dl className="mt-2 divide-y divide-slate-100">
          <Row label={t("totals.outstanding")}>
            <CurrencyAmount
              paise={openInvoices.reduce((sum, i) => sum + i.outstandingPaise, 0)}
            />
            <span className="block text-xs font-normal text-slate-600">
              {t("totals.openBills", {
                count: openInvoices.length,
                date: formatIsoDate(reportingPeriod.cutoffDate, locale),
              })}
            </span>
          </Row>
          <Row label={t("totals.sales")}>
            <CurrencyAmount
              paise={snapshot.monthlySales.reduce(
                (sum, m) => sum + m.netSalesPaise,
                0,
              )}
            />
          </Row>
        </dl>
      </section>

      {invoice ? (
        <section aria-labelledby="record-heading" className={CARD}>
          <h2 id="record-heading" className="text-base font-semibold text-slate-900">
            {t("record.heading")}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {t("record.intro", {
              period: formatReportingPeriod(reportingPeriod, locale),
            })}
          </p>
          <dl className="mt-2 divide-y divide-slate-100">
            <Row label={t("record.customer")}>
              <span translate="no">{invoice.customerName}</span>
            </Row>
            <Row label={t("record.invoice")}>
              <SourceIdentifier value={invoice.invoiceId} />
            </Row>
            <Row label={t("record.issued")}>
              <FormattedDate isoDate={invoice.issuedOn} />
            </Row>
            <Row label={t("record.sale", { month: month(invoice.issuedOn) })}>
              <CurrencyAmount paise={invoice.netSalesPaise} />
            </Row>
            <Row label={t("record.gross")}>
              <CurrencyAmount paise={invoice.grossPaise} />
            </Row>
            {invoice.allocations.map((receipt) => (
              <div key={receipt.receiptId} className="divide-y divide-slate-100">
                <Row label={t("record.receipt")}>
                  <SourceIdentifier value={receipt.receiptId} />
                </Row>
                <Row label={t("record.received")}>
                  <FormattedDate isoDate={receipt.allocatedOn} />
                </Row>
                <Row label={t("record.cash", { month: month(receipt.allocatedOn) })}>
                  <CurrencyAmount paise={receipt.amountPaise} />
                </Row>
              </div>
            ))}
            {invoice.settlementDays !== null ? (
              <Row label={t("record.days")}>
                {t("record.daysValue", { days: invoice.settlementDays })}
              </Row>
            ) : null}
            <Row label={t("record.balance")}>
              <CurrencyAmount paise={invoice.outstandingPaise} />
            </Row>
          </dl>
          {invoice.warnings.some((w) => w.code === "ONE_PAISA_ROUNDING") ? (
            <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm leading-6 text-amber-950">
              {t("record.rounding")}
            </p>
          ) : null}
        </section>
      ) : null}
    </>
  );
}

export default async function OwnerWorkspacePage() {
  const viewer = await requireOwnerPage();
  const t = await getTranslations("owner");
  const snapshot = await loadOwnerSnapshot();
  const pendingCount =
    (await loadOwnerApplication(viewer))?.pendingRequests.length ?? 0;
  const backLink = (
    <Link
      href={APP_ROUTES.workspace}
      className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-900 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
    >
      {t("awaitingSnapshot.backToWorkspace")}
    </Link>
  );

  return (
    <AppShell
      navItems={OWNER_NAV_ITEMS}
      roleBadge={t("header.roleBadge")}
      maxWidth="narrow"
      showMobileBottomNav
    >
      <div className="space-y-6">
        <header className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">
            {t("header.title")}
          </h1>
          <p className="text-sm leading-6 text-slate-700 sm:text-base">
            {t("header.subtitle")}
          </p>
        </header>

        {pendingCount > 0 ? (
          <Link
            href={APP_ROUTES.owner.application}
            className="flex min-h-11 flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm font-medium text-amber-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
          >
            {t("pendingBanner", { count: pendingCount })}
            <span className="underline">{t("pendingAction")}</span>
          </Link>
        ) : null}

        {snapshot === "missing" ? (
          <EmptyState
            title={t("awaitingSnapshot.title")}
            description={t("awaitingSnapshot.description")}
            action={backLink}
          />
        ) : snapshot === "invalid" ? (
          <ErrorState
            title={t("invalidSnapshot.title")}
            description={t("invalidSnapshot.description")}
            action={backLink}
          />
        ) : (
          <VerifiedRecord snapshot={snapshot} />
        )}

        <section aria-labelledby="planned-owner-modules-heading" className={CARD}>
          <h2
            id="planned-owner-modules-heading"
            className="text-base font-semibold text-slate-900"
          >
            {t("upcomingSections.heading")}
          </h2>
          <ul className="mt-3 space-y-2 text-sm leading-6 text-slate-700">
            <li>• {t("upcomingSections.collections")}</li>
            <li>• {t("upcomingSections.sales")}</li>
            <li>• {t("upcomingSections.loan")}</li>
          </ul>
        </section>
      </div>
    </AppShell>
  );
}
