import { getLocale, getTranslations } from "next-intl/server";
import { prisma } from "@/lib/db";
import { requirePageUser } from "@/lib/session";
import { formatDateTime, formatHkd } from "@/lib/format";
import { PayoutReviewForm } from "../AdminForms";

export const dynamic = "force-dynamic";

export default async function AdminPayoutsPage() {
  await requirePageUser("ADMIN");
  const [locale, t] = await Promise.all([getLocale(), getTranslations("admin")]);

  const payouts = await prisma.payoutRequest.findMany({
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    take: 80,
    include: {
      coach: {
        select: { displayName: true, user: { select: { email: true } } },
      },
    },
  });

  return (
    <div className="stack">
      <h1>{t("payouts")}</h1>
      {payouts.length === 0 ? (
        <div className="card muted">—</div>
      ) : (
        payouts.map((p) => (
          <div key={p.id} className="card stack-sm">
            <div className="row-between">
              <div>
                <strong>{p.coach.displayName}</strong> ({p.coach.user.email}) · {p.credits} credits (
                {formatHkd(p.amountHkd)})
              </div>
              <span
                className={`badge ${
                  p.status === "PAID"
                    ? "badge-jade"
                    : p.status === "REJECTED"
                      ? "badge-danger"
                      : "badge-amber"
                }`}
              >
                {p.status}
              </span>
            </div>
            <div className="muted">
              {p.method} · {p.accountInfo} · {formatDateTime(p.createdAt, locale)}
            </div>
            {p.status === "PENDING" && <PayoutReviewForm payoutId={p.id} />}
            {p.reviewNote && <div className="muted">Note: {p.reviewNote}</div>}
          </div>
        ))
      )}
    </div>
  );
}
