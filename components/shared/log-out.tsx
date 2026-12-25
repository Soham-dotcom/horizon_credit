"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { sendJson } from "@/lib/client/api";
import { Icon } from "./icon";
import { stopPush } from "./push-toggle";

/** Ends this browser's role. The saved application stays as it is. */
export function LogOut() {
  const t = useTranslations("common.logOut");
  const [busy, setBusy] = useState(false);

  async function logOut() {
    setBusy(true);
    try {
      // The next person on this device should not get this role's notifications.
      await stopPush().catch(() => {});
      await sendJson("DELETE", "/api/session");
      // A full page load, so nothing already read stays in memory or behind Back.
      window.location.replace("/");
    } catch {
      setBusy(false);
      window.alert(t("failed"));
    }
  }

  return (
    <button
      type="button"
      onClick={logOut}
      disabled={busy}
      aria-label={t("label")}
      title={t("label")}
      className="logOut inline-flex h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-lg px-2 text-sm font-medium hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-current disabled:opacity-60 lg:hover:bg-slate-200"
    >
      <Icon name="logout" />
      <span>{t("label")}</span>
    </button>
  );
}
