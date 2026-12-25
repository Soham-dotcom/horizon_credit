"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Button } from "./button";
import { BrandMark } from "./icon";

interface InstallEvent extends Event {
  prompt(): Promise<unknown>;
}

const never = () => () => {};

/** Turns on the offline page and notifications. It never stores figures. */
export function RegisterServiceWorker() {
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Plain http on a phone does not allow it. The app works without it.
      });
    }
  }, []);
  return null;
}

/** An install button where the browser offers one, otherwise short instructions. */
export function InstallApp() {
  const t = useTranslations("common.install");
  const [offer, setOffer] = useState<InstallEvent | null>(null);
  const place = useSyncExternalStore(
    never,
    () =>
      window.matchMedia("(display-mode: standalone)").matches
        ? "installed"
        : /iPhone|iPad/.test(navigator.userAgent)
          ? "ios"
          : "other",
    () => null,
  );

  useEffect(() => {
    const keep = (event: Event) => {
      event.preventDefault();
      setOffer(event as InstallEvent);
    };
    window.addEventListener("beforeinstallprompt", keep);
    return () => window.removeEventListener("beforeinstallprompt", keep);
  }, []);

  if (place === null || place === "installed") {
    return null;
  }
  return (
    <section
      aria-labelledby="install-heading"
      className="flex flex-wrap items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-navy text-white">
        <BrandMark />
      </span>
      <div className="min-w-0 flex-1 basis-56">
        <h2 id="install-heading" className="text-base font-semibold text-slate-950">
          {t("title")}
        </h2>
        <p className="text-sm leading-6 text-slate-700">{t(offer ? "text" : place)}</p>
      </div>
      {offer ? (
        <Button
          variant="outline"
          onClick={async () => {
            // The browser allows each offer to be used once.
            setOffer(null);
            await offer.prompt();
          }}
        >
          {t("action")}
        </Button>
      ) : null}
    </section>
  );
}
