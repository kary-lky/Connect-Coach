import { getLocale, getTranslations } from "next-intl/server";
import { prisma } from "@/lib/db";
import { requirePageUser } from "@/lib/session";
import { formatDateTime, formatHkd } from "@/lib/format";
import { TopUpForm } from "./TopUpForm";

export const dynamic = "force-dynamic";

export default async function CreditsPage() {
  const [user, locale, t] = await Promise.all([
    requirePageUser("STUDENT"),
    getLocale(),
    getTranslations("credits"),
  ]);

  const [packages, purchases, ledger] = await Promise.all([
    prisma.creditPackage.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    prisma.creditPurchase.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 25,
      include: { package: true },
    }),
    prisma.creditLedger.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 40,
    }),
  ]);

  const fpsId =
    process.env.PLATFORM_FPS_ID ||
    process.env.NEXT_PUBLIC_FPS_ID ||
    (process.env.SEED_DEMO === "true" ? "1234567" : "");
  const paymeLink =
    process.env.PLATFORM_PAYME_LINK ||
    process.env.NEXT_PUBLIC_PAYME_LINK ||
    "";

  return (
    <div className="stack" style={{ gap: 24 }}>
      <div className="row-between">
        <h1>{t("title")}</h1>
        <div className="stat-card" style={{ padding: "12px 20px" }}>
          <div className="stat-value">◈ {user.creditBalance}</div>
          <div className="stat-label">{t("balance")}</div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card stack">
          <h2>{t("topUpTitle")}</h2>
          <p className="muted" style={{ margin: 0 }}>
            {t("payInfo")}
          </p>
          <div className="alert alert-info stack-sm">
            {fpsId && (
              <div>
                <strong>{t("fpsId")}:</strong> <code>{fpsId}</code>
              </div>
            )}
            {paymeLink && (
              <div>
                <strong>{t("paymeLink")}:</strong> {paymeLink}
              </div>
            )}
            {!fpsId && !paymeLink && (
              <div>
                {locale === "zh-HK"
                  ? "平台尚未設定 FPS / PayMe 收款資料，請聯絡管理員取得轉帳資料。"
                  : "Platform FPS / PayMe payment details are not configured yet. Please contact an administrator."}
              </div>
            )}
          </div>
          <TopUpForm packages={packages} locale={locale} />
        </div>

        <div className="card stack">
          <h2>{t("purchasesTitle")}</h2>
          {purchases.length === 0 ? (
            <p className="muted">{t("noPurchases")}</p>
          ) : (
            <div className="stack-sm">
              {purchases.map((p) => (
                <div
                  key={p.id}
                  style={{
                    paddingBottom: 10,
                    borderBottom: "1px solid var(--border)",
                  }}
                >
                  <div className="row-between">
                    <strong>
                      {locale === "zh-HK" ? p.package.nameZh : p.package.nameEn} (+{p.credits})
                    </strong>
                    <span
                      className={`badge ${
                        p.status === "APPROVED"
                          ? "badge-jade"
                          : p.status === "REJECTED"
                            ? "badge-danger"
                            : "badge-amber"
                      }`}
                    >
                      {t(`reviewStatus.${p.status}`)}
                    </span>
                  </div>
                  <div className="muted">
                    {formatHkd(p.amountHkd)} · {p.method} · {formatDateTime(p.createdAt, locale)}{" "}
                    ·{" "}
                    <a
                      href={`/api/files/${p.receiptFileId}`}
                      target="_blank"
                      rel="noreferrer"
                      style={{ textDecoration: "underline" }}
                    >
                      {t("viewReceipt")}
                    </a>
                  </div>
                  {p.reviewNote && <div className="muted">Note: {p.reviewNote}</div>}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="card stack">
        <h2>{t("ledgerTitle")}</h2>
        {ledger.length === 0 ? (
          <p className="muted">{t("noLedger")}</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{locale === "zh-HK" ? "日期" : "Date"}</th>
                  <th>{locale === "zh-HK" ? "類別" : "Type"}</th>
                  <th>{locale === "zh-HK" ? "變動" : "Delta"}</th>
                  <th>{locale === "zh-HK" ? "結餘" : "Balance"}</th>
                  <th>{locale === "zh-HK" ? "備註" : "Note"}</th>
                </tr>
              </thead>
              <tbody>
                {ledger.map((l) => (
                  <tr key={l.id}>
                    <td>{formatDateTime(l.createdAt, locale)}</td>
                    <td>{t(`ledgerType.${l.type}`)}</td>
                    <td style={{ fontWeight: 700, color: l.delta >= 0 ? "var(--jade)" : "var(--danger)" }}>
                      {l.delta >= 0 ? `+${l.delta}` : l.delta}
                    </td>
                    <td>{l.balanceAfter}</td>
                    <td className="muted">{l.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
