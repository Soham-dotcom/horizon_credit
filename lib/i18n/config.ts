export const SUPPORTED_LOCALES = ["en", "hi", "mr"] as const;

export type AppLocale = (typeof SUPPORTED_LOCALES)[number];

export const DEFAULT_LOCALE: AppLocale = "en";

export const LOCALE_COOKIE_NAME = "horizon_locale";
export const LOCALE_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

export interface LocaleMetadata {
  readonly code: AppLocale;
  readonly nativeName: string;
  readonly englishName: string;
  readonly intlLocale: string;
}

export const LOCALE_METADATA: Record<AppLocale, LocaleMetadata> = {
  en: {
    code: "en",
    nativeName: "English",
    englishName: "English",
    intlLocale: "en-IN",
  },
  hi: {
    code: "hi",
    nativeName: "हिन्दी",
    englishName: "Hindi",
    intlLocale: "hi-IN",
  },
  mr: {
    code: "mr",
    nativeName: "मराठी",
    englishName: "Marathi",
    intlLocale: "mr-IN",
  },
};

export function isSupportedLocale(value: unknown): value is AppLocale {
  return (
    typeof value === "string" &&
    (SUPPORTED_LOCALES as readonly string[]).includes(value)
  );
}

/**
 * Resolves a valid AppLocale from an explicit cookie/preference value
 * or an HTTP Accept-Language header, defaulting to "en".
 */
export function resolveLocale(
  preferredValue?: string | null,
  acceptLanguageHeader?: string | null,
): AppLocale {
  if (preferredValue) {
    const normalized = preferredValue.trim().toLowerCase().split("-")[0];
    if (isSupportedLocale(normalized)) {
      return normalized;
    }
  }

  if (acceptLanguageHeader) {
    const candidates = acceptLanguageHeader.split(",");
    for (const entry of candidates) {
      const tag = entry.split(";")[0]?.trim().toLowerCase();
      const base = tag?.split("-")[0];
      if (isSupportedLocale(base)) {
        return base;
      }
    }
  }

  return DEFAULT_LOCALE;
}
