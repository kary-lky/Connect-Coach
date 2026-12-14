"use client";

import { Suspense, useActionState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { resetPasswordAction } from "@/server/actions/auth";
import { ActionAlert } from "@/components/ActionAlert";

function ResetInner() {
  const t = useTranslations("auth");
  const sp = useSearchParams();
  const token = sp.get("token") ?? "";
  const [state, formAction, pending] = useActionState(resetPasswordAction, null);

  return (
    <div className="auth-box card stack">
      <h1>{t("resetTitle")}</h1>
      <ActionAlert state={state} successMessage={t("resetDone")} />
      {state?.ok ? (
        <Link href="/login" className="btn btn-primary btn-full">
          {t("submitLogin")}
        </Link>
      ) : (
        <form action={formAction} className="stack">
          <input type="hidden" name="token" value={token} />
          <div className="field">
            <label htmlFor="password">{t("newPassword")}</label>
            <input
              id="password"
              name="password"
              type="password"
              required
              minLength={10}
              className="input"
            />
            <span className="muted" style={{ fontSize: "0.8rem" }}>
              {t("passwordHint")}
            </span>
          </div>
          <button type="submit" disabled={pending || !token} className="btn btn-primary btn-full">
            {t("resetSubmit")}
          </button>
        </form>
      )}
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetInner />
    </Suspense>
  );
}
