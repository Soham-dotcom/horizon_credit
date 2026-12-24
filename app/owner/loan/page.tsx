import { getLocale, getTranslations } from "next-intl/server";
import { LoanPlanner } from "@/components/owner/loan-planner";
import { CaseProblem, OwnerPage } from "@/components/owner/owner-page";
import { ErrorState } from "@/components/shared";
import { isHorizonApiError } from "@/lib/access";
import { formatIsoDate } from "@/lib/format";
import { resolveLocale } from "@/lib/i18n/config";
import { readApplication } from "@/lib/server/application-store";
import { replayLoanForViewer } from "@/lib/server/loan-replay";
import { monthLabel } from "@/lib/server/month-labels";
import { loadOwnerCase, requireOwnerPage } from "@/lib/server/owner-page";

export default async function LoanPage() {
  const viewer = await requireOwnerPage();
  const [loaded, application] = await Promise.all([
    loadOwnerCase(),
    readApplication().catch((error: unknown) => {
      if (isHorizonApiError(error)) {
        return null;
      }
      throw error;
    }),
  ]);
  const t = await getTranslations("owner");
  const locale = resolveLocale(await getLocale());

  if (typeof loaded === "string") {
    return (
      <OwnerPage title={t("loan.title")} subtitle={t("loan.subtitle")}>
        <CaseProblem reason={loaded} />
      </OwnerPage>
    );
  }
  if (application === null) {
    return (
      <OwnerPage title={t("loan.title")} subtitle={t("loan.subtitle")}>
        <ErrorState title={t("errors.load")} description={t("errors.loadText")} />
      </OwnerPage>
    );
  }

  const { snapshot } = loaded;
  return (
    <OwnerPage title={t("loan.title")} subtitle={t("loan.subtitle")}>
      <LoanPlanner
        key={application.applicationId}
        applicationId={application.applicationId}
        applicationRevision={application.applicationRevision}
        isDraft={application.status === "draft"}
        savedTerms={application.terms}
        initial={replayLoanForViewer(viewer, application, loaded, {
          caseId: application.caseId,
          scenario: application.terms,
        })}
        months={snapshot.monthlyCash.map(({ month }) => monthLabel(month, locale))}
        existingPaymentsPaise={
          snapshot.debt.principalPaidPaise + snapshot.debt.interestPaidPaise
        }
        existingLoanPaise={snapshot.debt.closingPrincipalPaise}
        endDate={formatIsoDate(snapshot.reportingPeriod.cutoffDate, locale)}
      />
    </OwnerPage>
  );
}
