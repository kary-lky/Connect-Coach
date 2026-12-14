import { getTranslations } from "next-intl/server";
import { prisma } from "@/lib/db";
import { requirePageUser } from "@/lib/session";
import { CoachReviewForm } from "../AdminForms";

export const dynamic = "force-dynamic";

export default async function AdminCoachesPage() {
  await requirePageUser("ADMIN");
  const t = await getTranslations("admin");

  const coaches = await prisma.coachProfile.findMany({
    orderBy: [{ status: "asc" }, { submittedAt: "desc" }],
    include: {
      user: { select: { email: true, status: true } },
      documents: { include: { file: { select: { id: true, originalName: true } } } },
    },
  });

  return (
    <div className="stack">
      <h1>{t("coaches")}</h1>
      {coaches.map((c) => (
        <div key={c.id} className="card stack-sm">
          <div className="row-between">
            <div>
              <strong>{c.displayName}</strong> <span className="muted">({c.user.email})</span>
            </div>
            <span className={`badge ${c.status === "APPROVED" ? "badge-jade" : "badge-amber"}`}>
              {c.status}
            </span>
          </div>
          <div className="muted">
            {c.headline} · {c.district} · {c.yearsExperience} yrs
          </div>
          <p style={{ margin: 0, color: "var(--ink-soft)" }}>{c.bio}</p>
          <div className="row" style={{ gap: 6 }}>
            {c.skills.map((s) => (
              <span key={s} className="tag">
                {s}
              </span>
            ))}
          </div>
          {c.documents.length > 0 && (
            <div className="row">
              {c.documents.map((d) => (
                <a
                  key={d.id}
                  href={`/api/files/${d.file.id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-outline btn-sm"
                >
                  📄 {d.title} ({t("viewFile")})
                </a>
              ))}
            </div>
          )}
          <CoachReviewForm coachId={c.id} currentStatus={c.status} />
        </div>
      ))}
    </div>
  );
}
