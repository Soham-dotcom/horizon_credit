import { cookies } from "next/headers";
import { getTranslations } from "next-intl/server";
import { AppShell, DemoRolePicker } from "@/components/shared";
import { readSessionToken, SESSION_COOKIE } from "@/lib/server/session";

export default async function HomePage() {
  const t = await getTranslations("common.workspace");
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const role = readSessionToken(token)?.role ?? null;
  const tBrand = await getTranslations("common.brand");

  return (
    <AppShell>
      <div className="space-y-6">
        <section
          aria-labelledby="workspace-heading"
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-2xs sm:p-8"
        >
          <div className="space-y-3">
            <p className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-900">
              {t("statusBadge")}
            </p>
            <h1
              id="workspace-heading"
              className="text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl"
            >
              {t("heading")}
            </h1>
            <p className="max-w-3xl text-sm leading-6 text-slate-600 sm:text-base">
              {tBrand("tagline")}
            </p>
            <p className="max-w-3xl text-sm leading-6 text-slate-700">
              {t("description")}
            </p>
          </div>
        </section>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <DemoRolePicker currentRole={role} />

          <section
            aria-labelledby="architecture-safeguards-heading"
            className="rounded-xl border border-slate-200 bg-white p-6 shadow-2xs"
          >
            <h2
              id="architecture-safeguards-heading"
              className="text-lg font-semibold text-slate-900"
            >
              {t("architectureTitle")}
            </h2>
            <ul className="mt-3 space-y-2.5 text-sm leading-6 text-slate-700">
              <li className="flex gap-2.5">
                <span aria-hidden="true" className="font-semibold text-slate-400">
                  •
                </span>
                <span>{t("safeguardPaise")}</span>
              </li>
              <li className="flex gap-2.5">
                <span aria-hidden="true" className="font-semibold text-slate-400">
                  •
                </span>
                <span>{t("safeguardDisclosure")}</span>
              </li>
              <li className="flex gap-2.5">
                <span aria-hidden="true" className="font-semibold text-slate-400">
                  •
                </span>
                <span>{t("safeguardLanguage")}</span>
              </li>
            </ul>
          </section>
        </div>
      </div>
    </AppShell>
  );
}
