import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { ShareForm } from "@/components/owner/share-form";
import { SharingHistory } from "@/components/owner/sharing-history";
import { OwnerPage } from "@/components/owner/owner-page";
import { CARD, LINK, Notice } from "@/components/owner/ui";
import {
  APP_ROUTES,
  ErrorState,
} from "@/components/shared";
import type { LoadedCase } from "@/lib/case/load";
import type { DisclosureCategory } from "@/lib/contracts";
import { cashFlow, concentration, obligations, salesDip } from "@/lib/finance";
import { formatCompactInrFromPaise, formatIsoDate } from "@/lib/format";
import { resolveLocale } from "@/lib/i18n/config";
import { customerRows } from "@/lib/server/collections";
import {
  loadOwnerApplication,
  loadOwnerCase,
  requireOwnerPage,
} from "@/lib/server/owner-page";

/** Every figure comes from the same calculations the lender's screens use. */
async function whatItSays(
  loaded: LoadedCase,
): Promise<Record<DisclosureCategory, string>> {
  const t = await getTranslations("owner.share.about");
  const locale = resolveLocale(await getLocale());
  // Keeps a minus sign on the same line as its amount.
  const short = (paise: number) =>
    formatCompactInrFromPaise(paise, locale).replace("₹", "\u2060₹");
  const { source } = loaded;
  const dip = salesDip(source, "summary");
  const rows = customerRows(loaded);
  const [first] = rows;
  const cash = cashFlow(source).value;
  return {
    monthly_sales: t("monthly_sales", {
      percent: Math.abs(dip.june.value.changePercent ?? 0).toFixed(2),
      august: short(dip.august.value.toPaise),
    }),
    buyer_concentration: t("buyer_concentration", {
      percent: (concentration(source).value.topThreePercent ?? 0).toFixed(2),
    }),
    unpaid_bills: t("unpaid_bills", {
      older: short(rows.reduce((sum, r) => sum + r.over60Paise, 0)),
      total: short(rows.reduce((sum, r) => sum + r.outstandingPaise, 0)),
    }),
    customer_detail: t("customer_detail", {
      customer: first?.name ?? "",
      amount: short(first?.over60Paise ?? 0),
    }),
    debt_and_cash: t("debt_and_cash", {
      repaid: short(obligations(source).value.principalPaidPaise),
      days: cash.negativeDays,
      low: short(cash.lowest.closingPaise),
      date: formatIsoDate(cash.lowest.date, locale),
    }),
    invoice_evidence: t("invoice_evidence"),
  };
}

export default async function SharePage() {
  const viewer = await requireOwnerPage();
  const [loaded, application] = await Promise.all([
    loadOwnerCase(),
    loadOwnerApplication(viewer),
  ]);
  const about = typeof loaded === "string" ? null : await whatItSays(loaded);
  const t = await getTranslations("owner");

  return (
    <OwnerPage title={t("share.title")} subtitle={t("share.subtitle")}>
        {application === null ? (
          <ErrorState title={t("errors.load")} description={t("errors.loadText")} />
        ) : (
          <>
            {application.pendingRequests.length > 0 ? (
              <Notice tone="warning">
                <p>{t("share.pending", { count: application.pendingRequests.length })}</p>
                <Link href={APP_ROUTES.owner.application} className={LINK}>
                  {t("share.pendingLink")}
                </Link>
              </Notice>
            ) : null}
            <section aria-labelledby="current-heading" className={CARD}>
              <h2 id="current-heading" className="text-base font-semibold text-slate-900">
                {t("share.current")}
              </h2>
              {application.grantedCategories.length === 0 ? (
                <p className="mt-1 text-sm leading-6 text-slate-700">
                  {t("share.currentNone")}
                </p>
              ) : (
                <ul className="mt-1 list-disc pl-5 text-sm leading-6 text-slate-700">
                  {application.grantedCategories.map((category) => (
                    <li key={category}>{t(`categories.${category}.name`)}</li>
                  ))}
                </ul>
              )}
              {application.status === "draft" ? (
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  {t("share.draftNote")}
                </p>
              ) : null}
            </section>
            <ShareForm
              key={application.applicationId}
              applicationId={application.applicationId}
              scopeRevision={application.scopeRevision}
              granted={application.grantedCategories}
              about={about}
            />
            <SharingHistory application={application} />
          </>
        )}
    </OwnerPage>
  );
}
