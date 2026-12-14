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
          await fetch("/api/locale", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ locale: next }),
          });
          router.refresh();
        });
      }}
      aria-label="Switch language"
    >
      {locale === "zh-HK" ? "EN" : "繁中"}
    </button>
  );
}
