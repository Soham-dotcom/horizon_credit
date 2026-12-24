import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { AbstractIntlMessages } from "next-intl";
import enCommon from "@/messages/en/common.json";
import enOwner from "@/messages/en/owner.json";
import hiCommon from "@/messages/hi/common.json";
import hiOwner from "@/messages/hi/owner.json";
import mrCommon from "@/messages/mr/common.json";
import mrOwner from "@/messages/mr/owner.json";
import type { AppLocale } from "./config";

type JsonRecord = Record<string, AbstractIntlMessages | string>;

const SOHAM_MESSAGES: Record<
  AppLocale,
  { readonly common: JsonRecord; readonly owner: JsonRecord }
> = {
  en: { common: enCommon, owner: enOwner },
  hi: { common: hiCommon, owner: hiOwner },
  mr: { common: mrCommon, owner: mrOwner },
};

const OPTIONAL_TEAMMATE_NAMESPACES = ["review", "finance"] as const;

async function loadOptionalNamespace(
  locale: AppLocale,
  namespace: (typeof OPTIONAL_TEAMMATE_NAMESPACES)[number],
): Promise<JsonRecord | null> {
  const filePath = path.join(
    process.cwd(),
    "messages",
    locale,
    `${namespace}.json`,
  );
  if (!existsSync(filePath)) {
    return null;
  }
  const raw = await readFile(filePath, "utf8");
  return JSON.parse(raw) as JsonRecord;
}

/**
 * Loads Soham-owned `common` and `owner` namespaces directly and
 * merges Kartik-owned `review` and `finance` namespaces when present.
 * Works cleanly before `review.json` and `finance.json` exist.
 */
export async function loadLocaleMessages(
  locale: AppLocale,
): Promise<AbstractIntlMessages> {
  const base = SOHAM_MESSAGES[locale];
  const merged: Record<string, AbstractIntlMessages> = {
    common: base.common,
    owner: base.owner,
  };

  for (const ns of OPTIONAL_TEAMMATE_NAMESPACES) {
    const optionalMessages = await loadOptionalNamespace(locale, ns);
    if (optionalMessages !== null) {
      merged[ns] = optionalMessages;
    }
  }

  return merged;
}
