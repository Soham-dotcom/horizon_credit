"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { sendJson } from "@/lib/client/api";
import { resolveLocale } from "@/lib/i18n/config";
import { Button } from "./button";

type PushState = "unsupported" | "off" | "on" | "refused";

const supported = () =>
  "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

async function currentSubscription() {
  const registration = await navigator.serviceWorker.getRegistration();
  return (await registration?.pushManager.getSubscription()) ?? null;
}

/** Turns this device's notifications off, if they are on. */
export async function stopPush() {
  const existing = supported() ? await currentSubscription() : null;
  if (existing) {
    await sendJson("DELETE", "/api/push", { endpoint: existing.endpoint });
    await existing.unsubscribe();
  }
}

/** Asks for permission only when the person presses the button. */
export function PushToggle() {
  const t = useTranslations("common.alerts.push");
  const locale = resolveLocale(useLocale());
  const [state, setState] = useState<PushState>("unsupported");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    async function read() {
      if (!supported()) {
        return;
      }
      if (Notification.permission === "denied") {
        setState("refused");
        return;
      }
      const subscription = await currentSubscription();
      setState(subscription ? "on" : "off");
      if (subscription) {
        // Keeps the role and language right after either one changes.
        await sendJson("POST", "/api/push", { subscription, locale });
      }
    }
    read().catch(() => setFailed(true));
  }, [locale]);

  async function toggle() {
    setBusy(true);
    setFailed(false);
    try {
      const existing = await currentSubscription();
      if (existing) {
        await sendJson("DELETE", "/api/push", { endpoint: existing.endpoint });
        await existing.unsubscribe();
        setState("off");
        return;
      }
      if ((await Notification.requestPermission()) !== "granted") {
        setState(Notification.permission === "denied" ? "refused" : "off");
        return;
      }
      const response = await fetch("/api/push", { cache: "no-store" });
      const { data } = await response.json();
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: data.publicKey,
      });
      try {
        await sendJson("POST", "/api/push", { subscription, locale });
      } catch (error) {
        await subscription.unsubscribe();
        throw error;
      }
      setState("on");
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  if (state === "unsupported") {
    return null;
  }
  return (
    <div className="mt-2 space-y-2 border-t border-slate-200 pt-3 text-sm leading-6 text-slate-700">
      <p>{t(state)}</p>
      {state === "refused" ? null : (
        <Button variant="outline" onClick={toggle} isLoading={busy} disabled={busy}>
          {t(state === "on" ? "turnOff" : "turnOn")}
        </Button>
      )}
      {failed ? (
        <p role="alert" className="text-rose-900">
          {t("failed")}
        </p>
      ) : null}
    </div>
  );
}
