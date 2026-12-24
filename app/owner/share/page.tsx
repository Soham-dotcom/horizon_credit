import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ShareForm } from "@/components/owner/share-form";
import { OwnerPage } from "@/components/owner/owner-page";
import { CARD, LINK, Notice } from "@/components/owner/ui";
import {
  APP_ROUTES,
  ErrorState,
} from "@/components/shared";
import { loadOwnerApplication, requireOwnerPage } from "@/lib/server/owner-page";

export default async function SharePage() {
  const viewer = await requireOwnerPage();
  const application = await loadOwnerApplication(viewer);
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
            />
          </>
        )}
    </OwnerPage>
  );
}
