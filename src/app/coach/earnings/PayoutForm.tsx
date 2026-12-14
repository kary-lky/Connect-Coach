"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { requestPayoutAction } from "@/server/actions/coach";
import { ActionAlert } from "@/components/ActionAlert";

export function PayoutForm({ maxCredits, minCredits }: { maxCredits: number; minCredits: number }) {
  const t = useTranslations("coach");
  const [state, formAction, pending] = useActionState(requestPayoutAction, null);

  return (
    <form action={formAction} className="stack">
      <ActionAlert state={state} successMessage={t("payoutSubmitted")} />
      <div className="grid-2">
        <div className="field">
          <label htmlFor="credits">{t("payoutCredits")}</label>
          <input
            id="credits"
            name="credits"
            type="number"
            min={minCredits}
            max={Math.max(minCredits, maxCredits)}
            defaultValue={Math.max(minCredits, maxCredits)}
            required
            className="input"
          />
        </div>
        <div className="field">
          <label htmlFor="method">{t("payoutMethod")}</label>
          <select id="method" name="method" defaultValue="FPS" className="select">
            <option value="FPS">FPS 轉數快</option>
            <option value="PAYME">PayMe</option>
          </select>
        </div>
      </div>
      <div className="field">
        <label htmlFor="accountInfo">{t("payoutAccount")}</label>
        <input id="accountInfo" name="accountInfo" required minLength={3} maxLength={200} className="input" />
      </div>
      <button
        type="submit"
        disabled={pending || maxCredits < minCredits}
        className="btn btn-primary"
        style={{ width: "fit-content" }}
      >
        {t("submitPayout")}
      </button>
    </form>
  );
}
