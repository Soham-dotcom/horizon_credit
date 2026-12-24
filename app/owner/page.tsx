import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { APP_ROUTES, AppShell, EmptyState } from "@/components/shared";

export default async function OwnerWorkspacePage() {
  const t = await getTranslations("owner");

  return (
    <AppShell roleBadge={t("header.roleBadge")} maxWidth="narrow">
      <div className="space-y-6">
        <header className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">
            {t("header.title")}
          </h1>
          <p className="text-sm leading-6 text-slate-700 sm:text-base">
            {t("header.subtitle")}
          </p>
        </header>

        <EmptyState
          title={t("awaitingSnapshot.title")}
          description={t("awaitingSnapshot.description")}
          action={
            <Link
              href={APP_ROUTES.workspace}
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-900 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
            >
              {t("awaitingSnapshot.backToWorkspace")}
            </Link>
          }
        />

        <section
          aria-labelledby="planned-owner-modules-heading"
          className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6"
        >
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
            <li>• {t("upcomingSections.application")}</li>
            <li>• {t("upcomingSections.share")}</li>
          </ul>
        </section>
      </div>
    </AppShell>
  );
}
