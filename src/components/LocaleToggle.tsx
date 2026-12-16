"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";

export function LocaleToggle({ locale }: { locale: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const next = locale === "zh-HK" ? "en" : "zh-HK";

  return (
    <button
      type="button"
      className="btn btn-ghost btn-sm"
      disabled={pending}
      onClick={() => {
        start(async () => {
          const isHttps = window.location.protocol === "https:";
          const inIframe = window.self !== window.top;
          // Set cookie immediately on the client as fallback, then persist via API.
          document.cookie = `cc_locale=${next}; Path=/; Max-Age=31536000; SameSite=${
            inIframe && isHttps ? "None; Secure" : "Lax"
          }`;
          try {
            await fetch("/api/locale", {
              method: "POST",
              credentials: "same-origin",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ locale: next }),
            });
          } catch {
            // Client cookie fallback already set above.
          }
          router.refresh();
        });
      }}
      aria-label="Switch language"
    >
      {locale === "zh-HK" ? "EN" : "繁中"}
    </button>
  );
}
