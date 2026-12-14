import { cookies } from "next/headers";
import { getRequestConfig } from "next-intl/server";

const SUPPORTED = new Set(["zh-HK", "en"]);

export default getRequestConfig(async () => {
  const store = await cookies();
  const raw = store.get("cc_locale")?.value;
  const locale = raw && SUPPORTED.has(raw) ? raw : "zh-HK";
  const messages = (await import(`../../messages/${locale}.json`)).default;
  return { locale, messages, timeZone: "Asia/Hong_Kong" };
});
