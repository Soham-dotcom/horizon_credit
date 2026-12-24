import { cookies, headers } from "next/headers";
import {
  type AppLocale,
  LOCALE_COOKIE_NAME,
  resolveLocale,
} from "./config";

export async function getRequestLocale(): Promise<AppLocale> {
  const cookieStore = await cookies();
  const cookieLocale = cookieStore.get(LOCALE_COOKIE_NAME)?.value ?? null;
  if (cookieLocale) {
    return resolveLocale(cookieLocale);
  }

  const headerStore = await headers();
  const acceptLanguage = headerStore.get("accept-language");
  return resolveLocale(null, acceptLanguage);
}
