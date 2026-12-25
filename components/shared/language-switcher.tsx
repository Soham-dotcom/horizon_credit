"use client";

import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useTransition } from "react";
import {
  type AppLocale,
  isSupportedLocale,
  LOCALE_COOKIE_MAX_AGE_SECONDS,
  LOCALE_COOKIE_NAME,
  LOCALE_METADATA,
  SUPPORTED_LOCALES,
} from "@/lib/i18n/config";

export function persistLocalePreference(nextLocale: AppLocale): void {
  document.cookie = `${LOCALE_COOKIE_NAME}=${encodeURIComponent(nextLocale)}; path=/; max-age=${LOCALE_COOKIE_MAX_AGE_SECONDS}; samesite=lax`;
  try {
    window.localStorage.setItem(LOCALE_COOKIE_NAME, nextLocale);
  } catch {
    // Cookie persistence remains authoritative when storage is restricted
  }
}

export function restorePendingLanguageFocus(
  activeLocale: AppLocale,
  isPending: boolean,
  pendingFocusRef: { current: AppLocale | null },
  buttonMap: Record<AppLocale, { focus: () => void } | null>,
): boolean {
  if (!isPending && pendingFocusRef.current === activeLocale) {
    const targetButton = buttonMap[activeLocale];
    pendingFocusRef.current = null;
    targetButton?.focus();
    return Boolean(targetButton);
  }
  return false;
}

export function LanguageSwitcher() {
  const rawLocale = useLocale();
  const activeLocale: AppLocale = isSupportedLocale(rawLocale)
    ? rawLocale
    : "en";
  const t = useTranslations("common.language");
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const pendingFocusLocaleRef = useRef<AppLocale | null>(null);
  const buttonRefs = useRef<Record<AppLocale, HTMLButtonElement | null>>({
    en: null,
    hi: null,
    mr: null,
  });

  useEffect(() => {
    document.documentElement.setAttribute("lang", activeLocale);
    restorePendingLanguageFocus(
      activeLocale,
      isPending,
      pendingFocusLocaleRef,
      buttonRefs.current,
    );
  }, [activeLocale, isPending]);

  function handleSelectLocale(nextLocale: AppLocale) {
    if (isPending || nextLocale === activeLocale) {
      return;
    }
    pendingFocusLocaleRef.current = nextLocale;
    persistLocalePreference(nextLocale);
    startTransition(() => {
      router.refresh();
    });
  }

  return (
    <div
      role="group"
      aria-label={t("label")}
      aria-busy={isPending}
      className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1"
    >
      <span className="sr-only">{t("label")}</span>
      {SUPPORTED_LOCALES.map((code) => {
        const meta = LOCALE_METADATA[code];
        const isActive = code === activeLocale;

        return (
          <button
            key={code}
            ref={(el) => {
              buttonRefs.current[code] = el;
            }}
            type="button"
            lang={code}
            aria-pressed={isActive}
            aria-disabled={isPending || undefined}
            onClick={() => handleSelectLocale(code)}
            className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-md px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 ${
              isPending ? "cursor-wait opacity-70" : ""
            } ${
              isActive
                ? "bg-white text-slate-950 shadow-xs ring-1 ring-slate-200"
                : "text-slate-700 hover:bg-white/60 hover:text-slate-950"
            }`}
          >
            {meta.nativeName}
          </button>
        );
      })}
      {isPending ? (
        <span className="sr-only" role="status" aria-live="polite">
          {t("switching")}
        </span>
      ) : null}
    </div>
  );
}
