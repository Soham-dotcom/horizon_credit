import { getLocale, getTranslations } from "next-intl/server";
import { ApplicationForm } from "@/components/owner/application-form";
import { RequestList } from "@/components/owner/request-list";
import { CARD, Row } from "@/components/owner/ui";
import {
  AppShell,
  CurrencyAmount,
  ErrorState,
  OWNER_NAV_ITEMS,
} from "@/components/shared";
import type { ProjectedApplicationView } from "@/lib/contracts";
import { emiPaise } from "@/lib/finance";
import { formatTimestamp } from "@/lib/format";
import { resolveLocale } from "@/lib/i18n/config";
import { loadOwnerApplication, requireOwnerPage } from "@/lib/server/owner-page";

type View = { readonly application: ProjectedApplicationView };

async function Status({ application }: View) {
  const t = await getTranslations("owner.application");
  const { terms } = application;
  return (
    <section aria-labelledby="status-heading" className={CARD}>
      <h2 id="status-heading" className="text-lg font-semibold text-slate-900">
        {t(`status.${application.status}`)}
      </h2>
      <p className="mt-1 text-sm leading-6 text-slate-700">
        <span className="font-medium">{t("nextLabel")}:</span>{" "}
        {t(`next.${application.status}`)}
      </p>
      {application.status === "draft" ? null : (
        <dl className="mt-3 divide-y divide-slate-100">
          <Row label={t("purpose")}>{t("purposeValue")}</Row>
          <Row label={t("amount")}>
            <CurrencyAmount paise={terms.principalPaise} />
          </Row>
          <Row label={t("rate")}>{t("rateValue", { rate: terms.annualRateBps / 100 })}</Row>
          <Row label={t("term")}>{t("termValue", { months: terms.termMonths })}</Row>
          <Row label={t("emi")}>
            <CurrencyAmount paise={emiPaise(terms.annualRateBps, terms.termMonths)} />
          </Row>
        </dl>
      )}
    </section>
  );
}

async function Decision({ application }: View) {
  const { decision } = application;
  if (!decision) {
    return null;
  }
  const t = await getTranslations("owner.application");
  const locale = resolveLocale(await getLocale());
  return (
    <section aria-labelledby="decision-heading" className={`${CARD} space-y-3`}>
      <div>
        <h2 id="decision-heading" className="text-base font-semibold text-slate-900">
          {t("decision")}: {t(`status.${decision.outcome}`)}
        </h2>
        <p className="text-sm text-slate-600">
          {t("decidedOn", { date: formatTimestamp(decision.decidedAt, locale) })}
        </p>
      </div>
      <div className="text-sm leading-6 text-slate-700">
        <h3 className="font-semibold text-slate-900">{t("why")}</h3>
        <p className="whitespace-pre-wrap break-words">{decision.ownerVisibleReason}</p>
      </div>
      {decision.conditions.length > 0 ? (
        <div className="text-sm leading-6 text-slate-700">
          <h3 className="font-semibold text-slate-900">{t("conditions")}</h3>
          <ul className="list-disc break-words pl-5">
            {decision.conditions.map((condition, index) => (
              <li key={index}>{condition}</li>
            ))}
          </ul>
        </div>
      ) : null}
      <div className="text-sm leading-6 text-slate-700">
        <h3 className="font-semibold text-slate-900">{t("yourNext")}</h3>
        <p className="break-words">{decision.nextActionForOwner}</p>
      </div>
      <p className="text-xs leading-5 text-slate-600">{t("noMoney")}</p>
    </section>
  );
}

async function Timeline({ application }: View) {
  const t = await getTranslations("owner.application");
  const tCategory = await getTranslations("owner.categories");
  const locale = resolveLocale(await getLocale());
  const requests = new Map(
    [...application.pendingRequests, ...application.resolvedRequests].map((r) => [
      r.requestId,
      r,
    ]),
  );
  return (
    <section aria-labelledby="timeline-heading" className={CARD}>
      <h2 id="timeline-heading" className="text-base font-semibold text-slate-900">
        {t("timeline")}
      </h2>
      <ol className="mt-3 space-y-4 border-l-2 border-slate-200 pl-4">
        {application.timeline.toReversed().map((event) => {
          const request = event.relatedRequestId
            ? requests.get(event.relatedRequestId)
            : undefined;
          // Other stored reasons are fixed English text, so show only what people wrote.
          const written =
            event.eventType === "information_requested"
              ? request?.reason
              : request?.responseNote;
          const about = request?.externalTopic
            ? [request.externalTopic]
            : (event.affectedCategories.length > 0
                ? event.affectedCategories
                : request?.category
                  ? [request.category]
                  : []
              ).map((category) => tCategory(`${category}.name`));
          return (
            <li key={event.eventId} className="text-sm leading-6">
              <p className="font-medium text-slate-900">
                {t(`event.${event.eventType}`)}
              </p>
              <p className="text-xs text-slate-600">
                <time dateTime={event.occurredAt}>
                  {formatTimestamp(event.occurredAt, locale)}
                </time>{" "}
                · {t(`by.${event.actorRole}`)}
              </p>
              {about.length > 0 ? (
                <p className="break-words text-slate-700">{about.join(", ")}</p>
              ) : null}
              {written ? (
                <p className="break-words text-slate-700">“{written}”</p>
              ) : null}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export default async function ApplicationPage() {
  const viewer = await requireOwnerPage();
  const application = await loadOwnerApplication(viewer);
  const t = await getTranslations("owner");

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
            {t("application.title")}
          </h1>
          <p className="text-sm leading-6 text-slate-700 sm:text-base">
            {t("application.subtitle")}
          </p>
        </header>

        {application === null ? (
          <ErrorState title={t("errors.load")} description={t("errors.loadText")} />
        ) : (
          <>
            <Status application={application} />
            <Decision application={application} />
            {application.status === "draft" ? (
              <ApplicationForm
                key={application.applicationId}
                applicationId={application.applicationId}
                applicationRevision={application.applicationRevision}
                scopeRevision={application.scopeRevision}
                terms={application.terms}
                emiPaise={emiPaise(
                  application.terms.annualRateBps,
                  application.terms.termMonths,
                )}
                granted={application.grantedCategories}
              />
            ) : (
              <RequestList
                applicationId={application.applicationId}
                applicationRevision={application.applicationRevision}
                scopeRevision={application.scopeRevision}
                granted={application.grantedCategories}
                requests={application.pendingRequests}
              />
            )}
            <Timeline application={application} />
          </>
        )}
      </div>
    </AppShell>
  );
}
