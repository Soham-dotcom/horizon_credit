"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import { type AlertType, isAlertFor } from "@/lib/alerts";
import type { ActorRole, GetApplicationResponse, VisibleTimelineEvent } from "@/lib/contracts";
import { formatTimestamp } from "@/lib/format";
import { resolveLocale } from "@/lib/i18n/config";
import { Icon } from "./icon";
import { APP_ROUTES } from "./navigation";
import { PushToggle } from "./push-toggle";

const CHECK_EVERY_MS = 15_000;
const SHOWN = 10;

type Alert = VisibleTimelineEvent & { readonly eventType: AlertType };

/** Remembers on this device which alert was seen last. Nothing else is stored. */
const seenKey = (role: ActorRole, applicationId: string) => `horizon-seen:${role}:${applicationId}`;

function readSeen(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** A bell with what the other side has done. Works on both roles' pages. */
export function Alerts({ role, application }: {
  readonly role: ActorRole;
  /** The review workspace already refreshes the authorised timeline. */
  readonly application?: Pick<GetApplicationResponse["data"], "applicationId" | "timeline">;
}) {
  const t = useTranslations("common.alerts");
  const tCategory = useTranslations("owner.categories");
  const locale = resolveLocale(useLocale());
  const router = useRouter();
  const panelId = useId();
  const newest = useRef<string | null | undefined>(undefined);
  const [state, setState] = useState<{
    readonly applicationId: string;
    readonly alerts: readonly Alert[];
    readonly seen: string | null;
  } | null>(null);

  useEffect(() => {
    if (application) return;
    let active = true;
    async function check() {
      if (document.hidden) {
        return;
      }
      try {
        const response = await fetch("/api/application", { cache: "no-store" });
        const body = (await response.json()) as GetApplicationResponse;
        // The lender is refused until the owner submits. That is not an alert.
        if (!active || !body.ok) {
          return;
        }
        const { applicationId, timeline } = body.data;
        const alerts = timeline.filter((event): event is Alert => isAlertFor(role, event));
        const last = alerts.at(-1)?.eventId ?? null;
        if (newest.current !== undefined && newest.current !== last) {
          router.refresh();
        }
        newest.current = last;
        setState({ applicationId, alerts, seen: readSeen(seenKey(role, applicationId)) });
      } catch {
        // Offline or restarting. The next check tries again.
      }
    }
    void check();
    const timer = setInterval(check, CHECK_EVERY_MS);
    window.addEventListener("focus", check);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener("focus", check);
    };
  }, [role, router, application]);

  const [localSeen, setLocalSeen] = useState(() =>
    application ? readSeen(seenKey(role, application.applicationId)) : null,
  );
  const alerts = application
    ? application.timeline.filter((event): event is Alert => isAlertFor(role, event))
    : state?.alerts ?? [];
  const seen = application ? localSeen : state?.seen;
  const unread = alerts.length - 1 - alerts.findIndex((a) => a.eventId === seen);

  function markSeen() {
    const last = alerts.at(-1)?.eventId;
    const id = application?.applicationId ?? state?.applicationId;
    if (!id || !last) {
      return;
    }
    try {
      localStorage.setItem(seenKey(role, id), last);
    } catch {
      // Private windows may refuse storage. The count then returns on reload.
    }
    if (application) setLocalSeen(last);
    else if (state) setState({ ...state, seen: last });
  }

  return (
    <>
      <button
        type="button"
        popoverTarget={panelId}
        aria-label={t("open", { count: unread })}
        className="relative grid h-11 w-11 shrink-0 place-items-center rounded-lg hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-current lg:hover:bg-slate-200"
      >
        <Icon name="bell" className="h-6 w-6" />
        {unread > 0 ? (
          <span
            aria-hidden="true"
            className="absolute top-0.5 right-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-[#b3261e] px-1 text-xs font-semibold text-white"
          >
            {unread}
          </span>
        ) : null}
      </button>
      <span role="status" className="sr-only">
        {unread > 0 ? t("open", { count: unread }) : null}
      </span>
      <div
        id={panelId}
        popover="auto"
        role="region"
        aria-label={t("title")}
        onToggle={(event) => {
          // Seen once the panel closes, so new ones stay marked while reading.
          if (event.newState === "closed") {
            markSeen();
          }
        }}
        className="fixed inset-auto top-16 right-4 m-0 max-h-[75dvh] w-[min(22rem,calc(100vw-2rem))] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-4 text-slate-900 shadow-2xl"
      >
        <h2 className="text-base font-semibold text-slate-950">{t("title")}</h2>
        {alerts.length === 0 ? (
          <p className="mt-2 text-sm leading-6 text-slate-700">{t("none")}</p>
        ) : (
          <ol className="mt-2 divide-y divide-slate-100">
            {alerts
              .map((alert, index) => ({ alert, isNew: index >= alerts.length - unread }))
              .toReversed()
              .slice(0, SHOWN)
              .map(({ alert, isNew }) => (
                <li key={alert.eventId} className="py-2.5 text-sm leading-6">
                  <p className="font-medium text-slate-950">
                    {isNew ? (
                      <span className="mr-2 rounded bg-brand-100 px-1.5 py-0.5 text-xs font-semibold text-brand-800">
                        {t("new")}
                      </span>
                    ) : null}
                    {t(`event.${alert.eventType}`)}
                  </p>
                  {alert.affectedCategories.length > 0 ? (
                    <p className="text-slate-700">
                      {alert.affectedCategories.map((c) => tCategory(`${c}.name`)).join(", ")}
                    </p>
                  ) : null}
                  <time dateTime={alert.occurredAt} className="text-xs text-slate-600">
                    {formatTimestamp(alert.occurredAt, locale)}
                  </time>
                </li>
              ))}
          </ol>
        )}
        {role === "owner" && alerts.length > 0 ? (
          <Link
            href={APP_ROUTES.owner.application}
            onClick={() => document.getElementById(panelId)?.hidePopover()}
            className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-700 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-brand-600"
          >
            {t("openApplication")}
          </Link>
        ) : null}
        <PushToggle />
      </div>
    </>
  );
}
