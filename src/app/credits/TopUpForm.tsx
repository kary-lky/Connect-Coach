"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { createPurchaseAction } from "@/server/actions/student";
import { ActionAlert } from "@/components/ActionAlert";
import { formatHkd } from "@/lib/format";

type Pkg = { id: string; nameEn: string; nameZh: string; credits: number; priceHkd: number };

export function TopUpForm({ packages, locale }: { packages: Pkg[]; locale: string }) {
  const t = useTranslations("credits");
  const [state, formAction, pending] = useActionState(createPurchaseAction, null);

  return (
    <form action={formAction} className="stack">
      <ActionAlert state={state} successMessage={t("submitted")} />

      <div className="field">
        <label htmlFor="packageId">{t("selectPackage")}</label>
        <select id="packageId" name="packageId" required className="select">
          {packages.map((p) => (
            <option key={p.id} value={p.id}>
              {locale === "zh-HK" ? p.nameZh : p.nameEn} — {p.credits} credits ({formatHkd(p.priceHkd)})
            </option>
          ))}
        </select>
      </div>

      <div className="grid-2">
        <div className="field">
          <label htmlFor="method">{t("method")}</label>
          <select id="method" name="method" defaultValue="FPS" className="select">
            <option value="FPS">FPS 轉數快</option>
            <option value="PAYME">PayMe</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="reference">{t("reference")}</label>
          <input id="reference" name="reference" maxLength={120} className="input" />
        </div>
      </div>

      <div className="field">
        <label htmlFor="receipt">{t("receipt")}</label>
        <input
          id="receipt"
          name="receipt"
          type="file"
          required
          accept="image/png,image/jpeg,image/webp,application/pdf"
          className="input"
        />
      </div>

      <button type="submit" disabled={pending} className="btn btn-primary">
        {t("submitPurchase")}
      </button>
    </form>
  );
}
