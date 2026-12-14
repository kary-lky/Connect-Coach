"use client";

import { useActionState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { loginAction } from "@/server/actions/auth";
import { ActionAlert } from "@/components/ActionAlert";

export function LoginForm({ changed }: { changed?: boolean }) {
  const t = useTranslations("auth");
  const [state, formAction, pending] = useActionState(loginAction, null);

  return (
    <div className="auth-box card stack">
      <div>
        <h1>{t("loginTitle")}</h1>
        <p className="subtitle">{t("loginSubtitle")}</p>
      </div>

      {changed && <div className="alert alert-success">{t("passwordChanged")}</div>}
      <ActionAlert state={state} />

      <form action={formAction} className="stack">
        <div className="field">
          <label htmlFor="email">{t("email")}</label>
          <input id="email" name="email" type="email" required autoComplete="email" className="input" />
        </div>
        <div className="field">
          <label htmlFor="password">{t("password")}</label>
          <input
            id="password"
            name="password"
            type="password"
            required
            autoComplete="current-password"
            className="input"
          />
        </div>
        <button type="submit" disabled={pending} className="btn btn-primary btn-full">
          {t("submitLogin")}
        </button>
      </form>

      <div className="row-between muted">
        <Link href="/forgot-password" style={{ textDecoration: "underline" }}>
          {t("forgotLink")}
        </Link>
        <span>
          {t("noAccount")}{" "}
          <Link href="/register" style={{ color: "var(--accent)", fontWeight: 600 }}>
            {t("submitRegister")}
          </Link>
        </span>
      </div>
    </div>
  );
}
