import { cookies } from "next/headers";
import { getTranslations } from "next-intl/server";
import { AppShell, DemoRolePicker, InstallApp } from "@/components/shared";
import { readSessionToken, SESSION_COOKIE } from "@/lib/server/session";

export default async function HomePage() {
  const t = await getTranslations("common.workspace");
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const role = readSessionToken(token)?.role ?? null;

  return (
    <AppShell>
      <div className="space-y-8">
        <header className="max-w-3xl space-y-3">
          <h1 className="text-3xl font-semibold tracking-tight text-balance text-slate-950 sm:text-4xl">
            {t("title")}
          </h1>
          <p className="text-base leading-7 text-slate-700">{t("intro")}</p>
          <p className="inline-flex rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-sm text-amber-950">
            {t("demo")}
          </p>
        </header>
        <DemoRolePicker currentRole={role} />
        <InstallApp />
        <section aria-labelledby="how-heading" className="border-t border-slate-200 pt-6">
          <h2 id="how-heading" className="text-lg font-semibold text-slate-950">
            {t("howTitle")}
          </h2>
          <ol className="mt-3 grid gap-4 sm:grid-cols-3">
            {(["how1", "how2", "how3"] as const).map((key, index) => (
              <li key={key} className="flex gap-3 text-sm leading-6 text-slate-700">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand-100 font-semibold text-brand-800">
                  {index + 1}
                </span>
                {t(key)}
              </li>
            ))}
          </ol>
        </section>
      </div>
    </AppShell>
  );
}
