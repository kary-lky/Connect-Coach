"use client";

import { useActionState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { forgotPasswordAction } from "@/server/actions/auth";
import { ActionAlert } from "@/components/ActionAlert";

export default function ForgotPasswordPage() {
  const t = useTranslations("auth");
  const [state, formAction, pending] = useActionState(forgotPasswordAction, null);

  return (
    <div className="auth-box card stack">
      <div>
        <h1>{t("forgotTitle")}</h1>
        <p className="subtitle">{t("forgotSubtitle")}</p>
      </div>
      <ActionAlert state={state} successMessage={t("forgotSent")} />
      <form action={formAction} className="stack">
        <div className="field">
          <label htmlFor="email">{t("email")}</label>
          <input id="email" name="email" type="email" required className="input" />
        </div>
        <button type="submit" disabled={pending} className="btn btn-primary btn-full">
          {t("forgotSubmit")}
        </button>
      </form>
      <Link href="/login" className="muted" style={{ textAlign: "center" }}>
        ← {t("submitLogin")}
      </Link>
    </div>
  );
}
