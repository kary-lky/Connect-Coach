import { getTranslations } from "next-intl/server";
import { requirePageUser } from "@/lib/session";
import { ChangePasswordForm } from "./ChangePasswordForm";

export default async function AccountPage() {
  const [user, t] = await Promise.all([requirePageUser(), getTranslations("auth")]);
  return (
    <div className="auth-box stack">
      <h1>{t("accountTitle")}</h1>
      <div className="card stack-sm">
        <div>
          <strong>{user.name}</strong>
          <div className="muted">
            {user.email} · {user.role}
          </div>
        </div>
      </div>
      <div className="card">
        <ChangePasswordForm />
      </div>
    </div>
  );
}
