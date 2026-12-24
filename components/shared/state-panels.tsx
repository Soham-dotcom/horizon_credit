import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

export type StatePanelTone = "neutral" | "loading" | "warning" | "error";

export interface StatePanelProps {
  readonly tone?: StatePanelTone;
  readonly badgeText: string;
  readonly title: string;
  readonly description?: string;
  readonly action?: ReactNode;
  readonly role?: "status" | "alert" | "region";
}

const TONE_STYLES: Record<
  StatePanelTone,
  { readonly card: string; readonly badge: string }
> = {
  neutral: {
    card: "border-slate-200 bg-white",
    badge: "border-slate-300 bg-slate-100 text-slate-800",
  },
  loading: {
    card: "border-slate-200 bg-white",
    badge: "border-sky-200 bg-sky-50 text-sky-900",
  },
  warning: {
    card: "border-amber-200 bg-amber-50/40",
    badge: "border-amber-300 bg-amber-100 text-amber-950",
  },
  error: {
    card: "border-rose-200 bg-rose-50/40",
    badge: "border-rose-300 bg-rose-100 text-rose-950",
  },
};

export function StatePanel({
  tone = "neutral",
  badgeText,
  title,
  description,
  action,
  role,
}: StatePanelProps) {
  const styles = TONE_STYLES[tone];

  return (
    <section
      role={role}
      aria-live={role === "status" ? "polite" : undefined}
      className={`rounded-xl border p-5 shadow-2xs sm:p-6 ${styles.card}`}
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${styles.badge}`}
          >
            {tone === "loading" ? (
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 animate-spin rounded-full border-2 border-current border-t-transparent"
              />
            ) : null}
            <span>{badgeText}</span>
          </span>
        </div>

        <div className="space-y-1.5">
          <h2 className="text-base font-semibold text-slate-900 sm:text-lg">
            {title}
          </h2>
          {description ? (
            <p className="text-sm leading-6 text-slate-700">{description}</p>
          ) : null}
        </div>

        {action ? <div className="pt-2">{action}</div> : null}
      </div>
    </section>
  );
}

export interface PresetStateProps {
  readonly title?: string;
  readonly description?: string;
  readonly action?: ReactNode;
}

export function LoadingState({
  title,
  description,
  action,
}: PresetStateProps) {
  const t = useTranslations("common.states");
  return (
    <StatePanel
      tone="loading"
      role="status"
      badgeText={t("loadingBadge")}
      title={title ?? t("loadingTitle")}
      description={description ?? t("loadingDescription")}
      action={action}
    />
  );
}

export function EmptyState({ title, description, action }: PresetStateProps) {
  const t = useTranslations("common.states");
  return (
    <StatePanel
      tone="neutral"
      badgeText={t("emptyBadge")}
      title={title ?? t("emptyTitle")}
      description={description ?? t("emptyDescription")}
      action={action}
    />
  );
}

export function ErrorState({ title, description, action }: PresetStateProps) {
  const t = useTranslations("common.states");
  return (
    <StatePanel
      tone="error"
      role="alert"
      badgeText={t("errorBadge")}
      title={title ?? t("errorTitle")}
      description={description ?? t("errorDescription")}
      action={action}
    />
  );
}

export function AccessDeniedState({
  title,
  description,
  action,
}: PresetStateProps) {
  const t = useTranslations("common.states");
  return (
    <StatePanel
      tone="warning"
      badgeText={t("deniedBadge")}
      title={title ?? t("deniedTitle")}
      description={description ?? t("deniedDescription")}
      action={action}
    />
  );
}
