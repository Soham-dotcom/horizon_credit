import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ShareForm } from "@/components/owner/share-form";
import { CARD, LINK, Notice } from "@/components/owner/ui";
import {
  APP_ROUTES,
  AppShell,
  ErrorState,
  OWNER_NAV_ITEMS,
} from "@/components/shared";
import { loadOwnerApplication, requireOwnerPage } from "@/lib/server/owner-page";

export default async function SharePage() {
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
            {t("share.title")}
          </h1>
          <p className="text-sm leading-6 text-slate-700 sm:text-base">
            {t("share.subtitle")}
          </p>
        </header>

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
      </div>
    </AppShell>
  );
}
