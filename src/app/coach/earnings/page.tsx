import { getLocale, getTranslations } from "next-intl/server";
import { prisma } from "@/lib/db";
import { requirePageUser } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { formatDateTime, formatHkd } from "@/lib/format";
import { PayoutForm } from "./PayoutForm";

export const dynamic = "force-dynamic";

export default async function CoachEarningsPage() {
  const [user, locale, t, settings] = await Promise.all([
    requirePageUser("COACH"),
    getLocale(),
    getTranslations("coach"),
    getSettings(),
  ]);

  const profile = await prisma.coachProfile.findUniqueOrThrow({
    where: { userId: user.id },
    include: {
      earnings: {
        orderBy: { createdAt: "desc" },
        take: 40,
        include: {
          booking: {
            include: {
              student: { select: { name: true } },
              slot: { select: { skill: true, startsAt: true } },
            },
          },
        },
      },
      payouts: { orderBy: { createdAt: "desc" }, take: 25 },
    },
  });

  return (
    <div className="stack" style={{ gap: 22 }}>
      <div className="row-between">
        <div>
          <h1>{t("earningsTitle")}</h1>
          <p className="subtitle">
            {t("rateNote", {
              fee: settings.platformFeePercent,
              rate: settings.hkdPerCredit,
              min: settings.minPayoutCredits,
            })}
          </p>
        </div>
        <div className="stat-card" style={{ padding: "12px 20px" }}>
          <div className="stat-value">◈ {profile.earningsBalance}</div>
          <div className="stat-label">
            {formatHkd(profile.earningsBalance * settings.hkdPerCredit * 100)}
          </div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card stack">
          <h2>{t("requestPayout")}</h2>
          <PayoutForm
            maxCredits={profile.earningsBalance}
            minCredits={settings.minPayoutCredits}
          />
        </div>

        <div className="card stack">
          <h2>{t("payoutHistory")}</h2>
          {profile.payouts.length === 0 ? (
            <p className="muted">—</p>
          ) : (
            <div className="stack-sm">
              {profile.payouts.map((p) => (
                <div key={p.id} style={{ paddingBottom: 10, borderBottom: "1px solid var(--border)" }}>
                  <div className="row-between">
                    <strong>
                      {p.credits} credits ({formatHkd(p.amountHkd)})
                    </strong>
                    <span
                      className={`badge ${
                        p.status === "PAID"
                          ? "badge-jade"
                          : p.status === "REJECTED"
                            ? "badge-danger"
                            : "badge-amber"
                      }`}
                    >
                      {t(`payoutStatus.${p.status}`)}
                    </span>
                  </div>
                  <div className="muted">
                    {p.method} · {p.accountInfo} · {formatDateTime(p.createdAt, locale)}
                  </div>
                  {p.reviewNote && <div className="muted">Note: {p.reviewNote}</div>}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="card stack">
        <h2>{t("earningHistory")}</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Session</th>
                <th>{t("gross")}</th>
                <th>{t("fee")}</th>
                <th>{t("net")}</th>
              </tr>
            </thead>
            <tbody>
              {profile.earnings.map((e) => (
                <tr key={e.id}>
                  <td>{formatDateTime(e.createdAt, locale)}</td>
                  <td>
                    {e.booking.slot.skill} ({e.booking.student.name})
                  </td>
                  <td>{e.grossCredits}</td>
                  <td className="muted">-{e.feeCredits}</td>
                  <td style={{ fontWeight: 700, color: "var(--jade)" }}>+{e.netCredits}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
