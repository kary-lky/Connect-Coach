import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { prisma } from "@/lib/db";
import { requirePageUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function AdminOverviewPage() {
  await requirePageUser("ADMIN");
  const t = await getTranslations("admin");

  const [pendingCoaches, pendingPurchases, pendingPayouts, totalUsers] = await Promise.all([
    prisma.coachProfile.count({ where: { status: "PENDING" } }),
    prisma.creditPurchase.count({ where: { status: "PENDING" } }),
    prisma.payoutRequest.count({ where: { status: "PENDING" } }),
    prisma.user.count(),
  ]);

  return (
    <div className="stack" style={{ gap: 22 }}>
      <h1>{t("title")}</h1>
      <div className="grid-4">
        <Link href="/admin/coaches" className="stat-card card-hover">
          <div className="stat-value">{pendingCoaches}</div>
          <div className="stat-label">{t("pendingCoaches")}</div>
        </Link>
        <Link href="/admin/purchases" className="stat-card card-hover">
          <div className="stat-value">{pendingPurchases}</div>
          <div className="stat-label">{t("pendingPurchases")}</div>
        </Link>
        <Link href="/admin/payouts" className="stat-card card-hover">
          <div className="stat-value">{pendingPayouts}</div>
          <div className="stat-label">{t("pendingPayouts")}</div>
        </Link>
        <Link href="/admin/users" className="stat-card card-hover">
          <div className="stat-value">{totalUsers}</div>
          <div className="stat-label">{t("totalUsers")}</div>
        </Link>
      </div>
    </div>
  );
}
