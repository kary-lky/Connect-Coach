"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { changePasswordAction } from "@/server/actions/auth";
import { ActionAlert } from "@/components/ActionAlert";

export function ChangePasswordForm() {
  const t = useTranslations("auth");
  const [state, formAction, pending] = useActionState(changePasswordAction, null);

  return (
    <form action={formAction} className="stack">
      <ActionAlert state={state} />
      <div className="field">
        <label htmlFor="currentPassword">{t("currentPassword")}</label>
        <input id="currentPassword" name="currentPassword" type="password" required className="input" />
      </div>
      <div className="field">
        <label htmlFor="newPassword">{t("newPassword")}</label>
        <input
          id="newPassword"
          name="newPassword"
          type="password"
          required
          minLength={10}
          className="input"
        />
        <span className="muted" style={{ fontSize: "0.8rem" }}>
          {t("passwordHint")}
        </span>
      </div>
      <button type="submit" disabled={pending} className="btn btn-primary">
        {t("changePassword")}
      </button>
    </form>
  );
}
