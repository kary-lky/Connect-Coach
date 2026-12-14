"use client";

import { useActionState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { registerAction } from "@/server/actions/auth";
import { ActionAlert } from "@/components/ActionAlert";

export function RegisterForm({
  defaultRole,
  locale,
}: {
  defaultRole: "STUDENT" | "COACH";
  locale: string;
}) {
  const t = useTranslations("auth");
  const [state, formAction, pending] = useActionState(registerAction, null);

  return (
    <div className="auth-box card stack">
      <div>
        <h1>{t("registerTitle")}</h1>
        <p className="subtitle">{t("registerSubtitle")}</p>
      </div>

      <ActionAlert state={state} />

      <form action={formAction} className="stack">
        <input type="hidden" name="locale" value={locale} />
        <div className="field">
          <label htmlFor="role">{t("role")}</label>
          <select id="role" name="role" defaultValue={defaultRole} className="select">
            <option value="STUDENT">{t("roleStudent")}</option>
            <option value="COACH">{t("roleCoach")}</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="name">{t("name")}</label>
          <input id="name" name="name" type="text" required minLength={2} maxLength={60} className="input" />
        </div>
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
            minLength={10}
            autoComplete="new-password"
            className="input"
          />
          <span className="muted" style={{ fontSize: "0.8rem" }}>
            {t("passwordHint")}
          </span>
        </div>
        <label className="checkbox-row">
          <input type="checkbox" name="acceptTerms" value="on" required />
          <span>
            {t("acceptTerms")} (
            <Link href="/legal/terms" style={{ textDecoration: "underline" }}>
              Terms
            </Link>{" "}
            /{" "}
            <Link href="/legal/privacy" style={{ textDecoration: "underline" }}>
              PDPO
            </Link>
            )
          </span>
        </label>
        <button type="submit" disabled={pending} className="btn btn-primary btn-full">
          {t("submitRegister")}
        </button>
      </form>

      <div className="muted" style={{ textAlign: "center" }}>
        {t("hasAccount")}{" "}
        <Link href="/login" style={{ color: "var(--accent)", fontWeight: 600 }}>
          {t("submitLogin")}
        </Link>
      </div>
    </div>
  );
}
