import { getTranslations } from "next-intl/server";
import { prisma } from "@/lib/db";
import { requirePageUser } from "@/lib/session";
import { deleteCoachDocAction } from "@/server/actions/coach";
import {
  CoachProfileForm,
  UploadDocForm,
  SubmitVerificationButton,
} from "./CoachProfileForms";

export const dynamic = "force-dynamic";

export default async function CoachProfilePage() {
  const [user, t] = await Promise.all([requirePageUser("COACH"), getTranslations("coach")]);
  const profile = await prisma.coachProfile.findUniqueOrThrow({
    where: { userId: user.id },
    include: {
      documents: {
        orderBy: { createdAt: "desc" },
        include: { file: { select: { id: true, originalName: true } } },
      },
    },
  });

  const canSubmit = profile.status === "DRAFT" || profile.status === "REJECTED";

  return (
    <div className="stack" style={{ gap: 22 }}>
      <div className="row-between">
        <h1>{t("profileTitle")}</h1>
        <span className={`badge ${profile.status === "APPROVED" ? "badge-jade" : "badge-amber"}`}>
          {profile.status}
        </span>
      </div>

      <div className="card">
        <CoachProfileForm profile={profile} />
      </div>

      <div className="card stack">
        <h2>{t("docsTitle")}</h2>
        {profile.documents.length > 0 && (
          <div className="stack-sm">
            {profile.documents.map((d) => (
              <div key={d.id} className="row-between" style={{ padding: "8px 0", borderBottom: "1px solid var(--border)" }}>
                <div>
                  <strong>{d.title}</strong>{" "}
                  <a
                    href={`/api/files/${d.file.id}`}
                    target="_blank"
                    rel="noreferrer"
                    className="muted"
                    style={{ textDecoration: "underline" }}
                  >
                    ({d.file.originalName})
                  </a>
                </div>
                <form action={deleteCoachDocAction}>
                  <input type="hidden" name="docId" value={d.id} />
                  <button type="submit" className="btn btn-danger btn-sm">
                    {t("deleteDoc")}
                  </button>
                </form>
              </div>
            ))}
          </div>
        )}
        <UploadDocForm />
      </div>

      {canSubmit && (
        <div className="card">
          <SubmitVerificationButton />
        </div>
      )}
    </div>
  );
}
