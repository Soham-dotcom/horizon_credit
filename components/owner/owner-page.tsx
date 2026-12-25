import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import {
  Alerts,
  AppShell,
  AskHorizon,
  EmptyState,
  ErrorState,
  LogOut,
  OWNER_NAV_ITEMS,
} from "@/components/shared";
import { CASE_ID } from "@/lib/case/adapter";
import type { CaseSnapshotError } from "@/lib/case/load";

/** Frame shared by every owner screen: menu, language choice and heading. */
export async function OwnerPage({
  title,
  subtitle,
  wide = false,
  children,
}: {
  readonly title: ReactNode;
  readonly subtitle?: ReactNode;
  readonly wide?: boolean;
  readonly children: ReactNode;
}) {
  const t = await getTranslations("owner.header");
  return (
    <AppShell
      navItems={OWNER_NAV_ITEMS}
      roleBadge={t("roleBadge")}
      actions={
        <>
          <Alerts role="owner" />
          <LogOut />
        </>
      }
      floating={<AskHorizon caseId={CASE_ID} />}
      maxWidth={wide ? "wide" : "narrow"}
    >
      <div className="space-y-6">
        <header className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight break-words text-slate-950 sm:text-3xl">
            {title}
          </h1>
          {subtitle ? (
            <p className="text-sm leading-6 text-slate-700 sm:text-base">{subtitle}</p>
          ) : null}
        </header>
        {children}
      </div>
    </AppShell>
  );
}

/** Shown in place of figures. Never falls back to example numbers. */
export async function CaseProblem({
  reason,
}: {
  readonly reason: CaseSnapshotError["reason"];
}) {
  const t = await getTranslations("owner");
  return reason === "missing" ? (
    <EmptyState
      title={t("awaitingSnapshot.title")}
      description={t("awaitingSnapshot.description")}
    />
  ) : (
    <ErrorState
      title={t("invalidSnapshot.title")}
      description={t("invalidSnapshot.description")}
    />
  );
}
