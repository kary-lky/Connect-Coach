import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { prisma } from "@/lib/db";
import { requirePageUser } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { formatHkd } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function CoachHubPage() {
  const [user, t, settings] = await Promise.all([
    requirePageUser("COACH"),
    getTranslations("coach"),
    getSettings(),
  ]);

  const profile = await prisma.coachProfile.findUniqueOrThrow({
    where: { userId: user.id },
  });

  const [upcoming, completed] = await Promise.all([
    prisma.booking.count({
      where: {
        status: "CONFIRMED",
        slot: { coachId: profile.id, startsAt: { gt: new Date() } },
      },
    }),
    prisma.booking.count({
      where: {
        status: { in: ["COMPLETED", "NO_SHOW"] },
        slot: { coachId: profile.id },
      },
    }),
  ]);

  const alertClass =
    profile.status === "APPROVED"
      ? "alert-success"
      : profile.status === "REJECTED" || profile.status === "SUSPENDED"
        ? "alert-error"
        : "alert-info";

  return (
    <div className="stack" style={{ gap: 22 }}>
      <h1>{t("dashboardTitle")}</h1>

      <div className={`alert ${alertClass}`}>
        <strong>{profile.status}</strong> — {t(`statusBanner.${profile.status}`)}
        {profile.reviewNote && <div style={{ marginTop: 6 }}>Review note: {profile.reviewNote}</div>}
      </div>

      <div className="grid-3">
        <div className="stat-card">
          <div className="stat-value">{upcoming}</div>
          <div className="stat-label">{t("upcomingCount")}</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">◈ {profile.earningsBalance}</div>
          <div className="stat-label">
            {t("earningsBalance")} ({formatHkd(profile.earningsBalance * settings.hkdPerCredit * 100)})
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{completed}</div>
          <div className="stat-label">{t("completedCount")}</div>
        </div>
      </div>

      <div className="grid-2">
        <Link href="/coach/profile" className="card card-hover">
          <h3>{t("editProfile")}</h3>
          <p className="muted" style={{ margin: 0 }}>
            {profile.displayName} · {profile.skills.join(", ") || "—"}
          </p>
        </Link>
        <Link href="/coach/slots" className="card card-hover">
          <h3>{t("manageSlots")}</h3>
          <p className="muted" style={{ margin: 0 }}>
            {t("createSlot")}
          </p>
        </Link>
        <Link href="/coach/bookings" className="card card-hover">
          <h3>{t("viewBookings")}</h3>
          <p className="muted" style={{ margin: 0 }}>
            {t("markComplete")}
          </p>
        </Link>
        <Link href="/coach/earnings" className="card card-hover">
          <h3>{t("viewEarnings")}</h3>
          <p className="muted" style={{ margin: 0 }}>
            {t("requestPayout")}
          </p>
        </Link>
      </div>
    </div>
  );
}
