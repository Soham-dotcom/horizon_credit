import { getRequestConfig } from "next-intl/server";
import { getRequestLocale } from "./locale-server";
import { loadLocaleMessages } from "./messages";

export default getRequestConfig(async () => {
  const locale = await getRequestLocale();
  const messages = await loadLocaleMessages(locale);

  return {
    locale,
    messages,
    timeZone: "Asia/Kolkata",
  };
});
