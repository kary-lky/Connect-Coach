import { getLocale, getTranslations } from "next-intl/server";
import { prisma } from "@/lib/db";
import { requirePageUser } from "@/lib/session";
import { formatDateTime, formatHkd } from "@/lib/format";
import { PurchaseReviewForm } from "../AdminForms";

export const dynamic = "force-dynamic";

export default async function AdminPurchasesPage() {
  await requirePageUser("ADMIN");
  const [locale, t] = await Promise.all([getLocale(), getTranslations("admin")]);

  const purchases = await prisma.creditPurchase.findMany({
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    take: 80,
    include: {
      user: { select: { name: true, email: true } },
      package: true,
    },
  });

  return (
    <div className="stack">
      <h1>{t("purchases")}</h1>
      {purchases.length === 0 ? (
        <div className="card muted">—</div>
      ) : (
        purchases.map((p) => (
          <div key={p.id} className="card stack-sm">
            <div className="row-between">
              <div>
                <strong>
                  {p.user.name} ({p.user.email})
                </strong>{" "}
                · {p.package.nameZh} (+{p.credits} credits / {formatHkd(p.amountHkd)})
              </div>
              <span
                className={`badge ${
                  p.status === "APPROVED"
                    ? "badge-jade"
                    : p.status === "REJECTED"
                      ? "badge-danger"
                      : "badge-amber"
                }`}
              >
                {p.status}
              </span>
            </div>
            <div className="row muted">
              <span>
                {p.method} {p.reference ? `· Ref: ${p.reference}` : ""} ·{" "}
                {formatDateTime(p.createdAt, locale)}
              </span>
              <a
                href={`/api/files/${p.receiptFileId}`}
                target="_blank"
                rel="noreferrer"
                className="btn btn-outline btn-sm"
              >
                🧾 {t("viewFile")}
              </a>
            </div>
            {p.status === "PENDING" && <PurchaseReviewForm purchaseId={p.id} />}
            {p.reviewNote && <div className="muted">Note: {p.reviewNote}</div>}
          </div>
        ))
      )}
    </div>
  );
}
