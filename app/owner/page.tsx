import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { HomeCharts } from "@/components/owner/home-charts";
import { CaseProblem, OwnerPage } from "@/components/owner/owner-page";
import { CARD, LINK, Money, Notice } from "@/components/owner/ui";
import { APP_ROUTES, AskPrompt, Icon, type IconName } from "@/components/shared";
import type { LoadedCase } from "@/lib/case/load";
import type { ApplicationStatus, ProjectedApplicationView } from "@/lib/contracts";
import { cashFlow, receivables, replayLoan } from "@/lib/finance";
import {
  formatCompactInrFromPaise,
  formatInrFromPaise,
  formatIsoDate,
  formatMonthKey,
  formatReportingPeriod,
  formatTimestamp,
} from "@/lib/format";
import { resolveLocale } from "@/lib/i18n/config";
import { billHref, customerHref, customerRows } from "@/lib/server/collections";
import { monthLabel } from "@/lib/server/month-labels";
import {
  loadOwnerApplication,
  loadOwnerCase,
  requireOwnerPage,
} from "@/lib/server/owner-page";

/** Shared example from WORK-SPLIT.md §4: December sale, January cash. */
const TRACED_BILL = "SGP/2512/0001";

/** One hue, darker as bills get older. */
const AGE_COLORS = ["#bfe5de", "#6fc2b5", "#1f9484", "#05574d"];
const AGE_KEYS = ["0_30", "31_60", "61_90", "91_plus"] as const;

const STEPS = ["draft", "sent", "review", "decided"] as const;
const STEP_OF: Record<ApplicationStatus, number> = {
  draft: 0,
  submitted: 1,
  under_review: 2,
  information_requested: 2,
  owner_responded: 2,
  approved: 3,
  conditional: 3,
  declined: 3,
};

const ACTION =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2";

function Tile({
  icon,
  label,
  note,
  paise,
  href,
}: {
  readonly icon: IconName;
  readonly label: string;
  readonly note: string;
  readonly paise: number;
  readonly href: string;
}) {
  return (
    <Link
      href={href}
      className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-colors hover:border-brand-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
    >
      <span className="flex items-center gap-2 text-sm font-medium text-slate-700">
        <span className="hidden h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-700 min-[400px]:grid">
          <Icon name={icon} />
        </span>
        {label}
      </span>
      <span className="mt-2 text-xl font-semibold tracking-tight text-slate-950 sm:text-2xl">
        <Money paise={paise} />
      </span>
      <span className="mt-auto pt-1 text-xs leading-5 text-slate-600">{note}</span>
    </Link>
  );
}

async function FirstAction({ loaded }: { readonly loaded: LoadedCase }) {
  const t = await getTranslations("owner.home");
  const locale = resolveLocale(await getLocale());
  const [first] = customerRows(loaded);
  if (!first || first.priorityInvoiceIds.length === 0) {
    return null;
  }
  return (
    <section
      aria-labelledby="first-heading"
      className="rounded-2xl bg-navy p-5 text-white shadow-sm sm:p-6"
    >
      <p className="text-sm font-medium text-gold">{t("first")}</p>
      <div className="mt-1 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="first-heading" className="text-xl font-semibold tracking-tight sm:text-2xl">
            {t("review", { count: first.priorityInvoiceIds.length, customer: first.name })}
          </h2>
          <p className="mt-1 text-sm leading-6 text-slate-200">
            {t("reviewWhy", { amount: formatCompactInrFromPaise(first.over60Paise, locale) })}
          </p>
        </div>
        <Link
          href={customerHref(first.name, "priority")}
          className={`${ACTION} w-full bg-white text-navy hover:bg-brand-50 focus-visible:outline-white sm:w-auto`}
        >
          {t("reviewAction")}
          <Icon name="arrow" className="h-4 w-4" />
        </Link>
      </div>
    </section>
  );
}

async function Tiles({ loaded }: { readonly loaded: LoadedCase }) {
  const t = await getTranslations("owner.home");
  const locale = resolveLocale(await getLocale());
  const { snapshot } = loaded;
  const rows = customerRows(loaded);
  const cutoff = formatIsoDate(snapshot.reportingPeriod.cutoffDate, locale);
  return (
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      <Tile
        icon="collections"
        label={t("collect")}
        paise={rows.reduce((sum, r) => sum + r.outstandingPaise, 0)}
        note={t("collectNote", { count: rows.reduce((sum, r) => sum + r.openCount, 0) })}
        href={APP_ROUTES.owner.collections}
      />
      <Tile
        icon="cash"
        label={t("cash")}
        paise={snapshot.monthlyCash.at(-1)?.closingCashPaise ?? 0}
        note={t("cashNote", { date: cutoff })}
        href={APP_ROUTES.owner.loan}
      />
      <Tile
        icon="sales"
        label={t("sales")}
        paise={snapshot.monthlySales.reduce((sum, m) => sum + m.netSalesPaise, 0)}
        note={t("salesNote")}
        href={APP_ROUTES.owner.sales}
      />
      <Tile
        icon="bank"
        label={t("loan")}
        paise={snapshot.debt.closingPrincipalPaise}
        note={`${t("suppliers")}: ${formatCompactInrFromPaise(snapshot.debt.supplierPayablesPaise, locale)}`}
        href={APP_ROUTES.owner.loan}
      />
    </div>
  );
}

async function WhoOwes({ loaded }: { readonly loaded: LoadedCase }) {
  const t = await getTranslations("owner.home");
  const tBand = await getTranslations("owner.preview.bands");
  const locale = resolveLocale(await getLocale());
  const rows = customerRows(loaded).slice(0, 5);
  const largest = Math.max(...rows.map((r) => r.outstandingPaise), 1);
  const { bands, openPaise } = receivables(loaded.source).value;
  const short = (paise: number) => formatCompactInrFromPaise(paise, locale);

  return (
    <section aria-labelledby="owed-heading" className={CARD}>
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <h2 id="owed-heading" className="text-base font-semibold text-slate-950">
          {t("owed")}
        </h2>
        <Link href={APP_ROUTES.owner.collections} className={LINK}>
          {t("seeAll")}
        </Link>
      </div>

      <div className="mt-2 flex flex-wrap gap-x-4 text-xs text-slate-700">
        <span className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-2.5 w-2.5 rounded-sm bg-[#009883]" />
          {t("newer")}
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-2.5 w-2.5 rounded-sm bg-[#d96a1c]" />
          {t("old60")}
        </span>
      </div>
      <ol className="mt-1 divide-y divide-slate-100">
        {rows.map((row) => (
          <li key={row.name}>
            <Link
              href={customerHref(row.name, "priority")}
              className="block rounded-md py-2.5 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-brand-600"
            >
              <span className="flex items-baseline justify-between gap-3 text-sm">
                <span translate="no" className="font-medium text-slate-900">{row.name}</span>
                <span className="shrink-0 font-semibold text-slate-950">{short(row.outstandingPaise)}</span>
              </span>
              <span
                aria-hidden="true"
                className="mt-1.5 flex h-2 gap-0.5 overflow-hidden rounded-full"
                style={{ width: `${(row.outstandingPaise / largest) * 100}%` }}
              >
                {row.over60Paise > 0 ? (
                  <span
                    className="rounded-full bg-[#d96a1c]"
                    style={{ width: `${(row.over60Paise / row.outstandingPaise) * 100}%` }}
                  />
                ) : null}
                <span className="grow rounded-full bg-[#009883]" />
              </span>
              {row.over60Paise > 0 ? (
                <span className="mt-1 block text-xs text-amber-900">
                  {t("old60")}: {short(row.over60Paise)}
                </span>
              ) : null}
            </Link>
          </li>
        ))}
      </ol>

      <h3 className="mt-4 text-sm font-semibold text-slate-900">{t("ages")}</h3>
      <div aria-hidden="true" className="mt-2 flex h-3 gap-0.5 overflow-hidden rounded-full">
        {bands.map((band, index) => (
          <span
            key={band.minDays}
            style={{
              width: `${(band.outstandingPaise / openPaise) * 100}%`,
              background: AGE_COLORS[index],
            }}
          />
        ))}
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
        {bands.map((band, index) => {
          const key = AGE_KEYS[index];
          return key ? (
            <div key={key}>
              <dt className="flex items-center gap-1.5 text-xs text-slate-600">
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 shrink-0 rounded-sm"
                  style={{ background: AGE_COLORS[index] }}
                />
                {tBand(key)}
              </dt>
              <dd className="text-sm font-semibold text-slate-950">{short(band.outstandingPaise)}</dd>
            </div>
          ) : null;
        })}
      </dl>
    </section>
  );
}

async function MachineLoan({
  application,
  loaded,
}: {
  readonly application: ProjectedApplicationView;
  readonly loaded: LoadedCase | null;
}) {
  const t = await getTranslations("owner");
  const locale = resolveLocale(await getLocale());
  const { terms, status } = application;
  const step = STEP_OF[status];
  const replay = loaded
    ? replayLoan(loaded.source, terms.annualRateBps, terms.termMonths).value
    : null;
  const short = (paise: number) =>
    formatCompactInrFromPaise(paise, locale).replace("₹", "\u2060₹");

  return (
    <section aria-labelledby="application-heading" className={CARD}>
      <h2 id="application-heading" className="text-base font-semibold text-slate-950">
        {t("home.machine")}
      </h2>
      <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">
        {short(terms.principalPaise)}
      </p>
      {replay ? (
        <p className="text-sm leading-6 text-slate-600">
          {t("home.machineEmi", {
            emi: formatInrFromPaise(Math.round(replay.emiPaise / 100) * 100),
            rate: terms.annualRateBps / 100,
            months: terms.termMonths,
          })}
        </p>
      ) : null}

      <ol className="mt-4 grid grid-cols-4">
        {STEPS.map((key, index) => (
          <li
            key={key}
            aria-current={index === step ? "step" : undefined}
            className="relative text-center text-[11px] leading-tight font-medium"
          >
            {index > 0 ? (
              <span
                aria-hidden="true"
                className={`absolute top-3 right-1/2 h-0.5 w-full ${index <= step ? "bg-brand-600" : "bg-slate-200"}`}
              />
            ) : null}
            <span
              className={`relative z-10 mx-auto mb-1 grid h-6 w-6 place-items-center rounded-full border-2 text-xs ${
                index <= step
                  ? "border-brand-600 bg-brand-600 text-white"
                  : "border-slate-300 bg-white text-slate-600"
              }`}
            >
              {index + 1}
            </span>
            <span className={index === step ? "text-brand-800" : "text-slate-600"}>
              {t(`home.steps.${key}`)}
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-4 text-sm font-semibold text-slate-950">{t(`application.status.${status}`)}</p>
      <p className="text-sm leading-6 text-slate-700">{t(`application.next.${status}`)}</p>
      <Link
        href={APP_ROUTES.owner.application}
        className={`${ACTION} mt-3 w-full bg-brand-700 text-white hover:bg-brand-800 focus-visible:outline-brand-600`}
      >
        {t("home.applicationAction")}
      </Link>

      {replay ? (
        <div className="mt-4">
          <Notice tone={replay.weakest.adjustedPaise < 0 ? "warning" : "info"}>
            {replay.weakest.adjustedPaise < 0
              ? t("home.machineLow", {
                  month: formatMonthKey(replay.weakest.month, locale),
                  amount: short(replay.weakest.adjustedPaise),
                })
              : t("home.machineOk")}
          </Notice>
        </div>
      ) : null}
      <Link href={APP_ROUTES.owner.loan} className={LINK}>
        {t("home.loanAction")}
      </Link>
    </section>
  );
}

async function Sharing({ application }: { readonly application: ProjectedApplicationView }) {
  const t = await getTranslations("owner");
  const { grantedCategories } = application;
  return (
    <section aria-labelledby="sharing-heading" className={CARD}>
      <h2 id="sharing-heading" className="text-base font-semibold text-slate-950">
        {t("home.sharing")}
      </h2>
      <p className="mt-1 text-sm leading-6 text-slate-700">
        {grantedCategories.length === 0
          ? t("home.sharingNone")
          : t("home.sharingCount", { count: grantedCategories.length })}
      </p>
      {grantedCategories.length > 0 ? (
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {grantedCategories.map((category) => (
            <li
              key={category}
              className="rounded-md border border-brand-200 bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-800"
            >
              {t(`categories.${category}.name`)}
            </li>
          ))}
        </ul>
      ) : null}
      <Link href={APP_ROUTES.owner.share} className={LINK}>
        {t("home.sharingAction")}
      </Link>
    </section>
  );
}

async function CashWarning({ loaded }: { readonly loaded: LoadedCase }) {
  const t = await getTranslations("owner.home");
  const locale = resolveLocale(await getLocale());
  const { lowest } = cashFlow(loaded.source).value;
  if (lowest.closingPaise >= 0) {
    return null;
  }
  return (
    <section
      aria-labelledby="watch-heading"
      className="flex gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950"
    >
      <Icon name="alert" className="mt-0.5 h-5 w-5" />
      <div>
        <h2 id="watch-heading" className="text-sm font-semibold">{t("watch")}</h2>
        <p className="text-sm leading-6">
          {t("cashLow", {
            // A word joiner keeps the minus sign on the same line as the amount.
            amount: formatCompactInrFromPaise(lowest.closingPaise, locale).replace("₹", "\u2060₹"),
            date: formatIsoDate(lowest.date, locale),
          })}
        </p>
      </div>
    </section>
  );
}

export default async function OwnerHomePage() {
  const viewer = await requireOwnerPage();
  const [result, application] = await Promise.all([
    loadOwnerCase(),
    loadOwnerApplication(viewer),
  ]);
  const t = await getTranslations("owner");
  const locale = resolveLocale(await getLocale());
  const loaded = typeof result === "string" ? null : result;
  const pendingCount = application?.pendingRequests.length ?? 0;

  return (
    <OwnerPage
      wide
      title={t("home.hello")}
      subtitle={
        loaded
          ? `${loaded.snapshot.businessName} · ${formatReportingPeriod(loaded.snapshot.reportingPeriod, locale)}`
          : undefined
      }
    >
      {pendingCount > 0 ? (
        <Link
          href={APP_ROUTES.owner.application}
          className="flex min-h-11 flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm font-semibold text-amber-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
        >
          {t("pendingBanner", { count: pendingCount })}
          <span className="underline">{t("pendingAction")}</span>
        </Link>
      ) : null}
      {typeof result === "string" ? <CaseProblem reason={result} /> : null}
      {loaded ? <FirstAction loaded={loaded} /> : null}
      {loaded ? <Tiles loaded={loaded} /> : null}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        {loaded ? (
          <div className="min-w-0 space-y-5">
            <WhoOwes loaded={loaded} />
            <HomeCharts
              months={loaded.snapshot.monthlySales.map(({ month }) => monthLabel(month, locale))}
              salesPaise={loaded.snapshot.monthlySales.map((m) => m.netSalesPaise)}
              cashPaise={loaded.snapshot.monthlyCash.map((m) => m.closingCashPaise)}
            />
          </div>
        ) : null}
        <div className="min-w-0 space-y-5">
          <AskPrompt />
          {application ? <MachineLoan application={application} loaded={loaded} /> : null}
          {application ? <Sharing application={application} /> : null}
          {loaded ? <CashWarning loaded={loaded} /> : null}
        </div>
      </div>

      {loaded ? (
        <footer>
          {loaded.snapshot.invoices.some((i) => i.invoiceId === TRACED_BILL) ? (
            <Link href={billHref(TRACED_BILL, "priority")} className={LINK}>
              {t("home.trace")}
            </Link>
          ) : null}
          <p className="text-xs leading-5 text-slate-600">
            {t("home.period", {
              period: formatReportingPeriod(loaded.snapshot.reportingPeriod, locale),
              date: formatTimestamp(loaded.preparedAt, locale),
            })}
          </p>
        </footer>
      ) : null}
    </OwnerPage>
  );
}
