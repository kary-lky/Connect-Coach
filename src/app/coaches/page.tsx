import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function CoachesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; mode?: string }>;
}) {
  const [t, sp] = await Promise.all([getTranslations("coaches"), searchParams]);
  const q = (sp.q ?? "").trim();
  const mode = sp.mode === "ONLINE" || sp.mode === "IN_PERSON" ? sp.mode : "";

  const coaches = await prisma.coachProfile.findMany({
    where: {
      status: "APPROVED",
      ...(q
        ? {
            OR: [
              { displayName: { contains: q, mode: "insensitive" } },
              { headline: { contains: q, mode: "insensitive" } },
              { bio: { contains: q, mode: "insensitive" } },
              { skills: { has: q } },
            ],
          }
        : {}),
      ...(mode
        ? {
            slots: {
              some: { status: "OPEN", startsAt: { gt: new Date() }, mode },
            },
          }
        : {}),
    },
    orderBy: [{ ratingAvg: "desc" }, { ratingCount: "desc" }],
    // Strict public projection — never returns documents, review notes, or earnings.
    select: {
      id: true,
      displayName: true,
      headline: true,
      skills: true,
      languages: true,
      district: true,
      yearsExperience: true,
      ratingAvg: true,
      ratingCount: true,
      _count: {
        select: {
          slots: { where: { status: "OPEN", startsAt: { gt: new Date() } } },
        },
      },
    },
  });

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h1>{t("title")}</h1>
          <p className="subtitle">{t("subtitle")}</p>
        </div>
      </div>

      <form method="GET" className="card row" style={{ gap: 10 }}>
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder={t("searchPlaceholder")}
          className="input"
          style={{ flex: "1 1 240px" }}
        />
        <select name="mode" defaultValue={mode} className="select" style={{ width: 160 }}>
          <option value="">{t("modeAll")}</option>
          <option value="ONLINE">{t("modeOnline")}</option>
          <option value="IN_PERSON">{t("modeInPerson")}</option>
        </select>
        <button type="submit" className="btn btn-navy">
          {t("filterBtn")}
        </button>
      </form>

      {coaches.length === 0 ? (
        <div className="card muted" style={{ textAlign: "center", padding: 40 }}>
          {t("empty")}
        </div>
      ) : (
        <div className="grid-3">
          {coaches.map((c) => (
            <article key={c.id} className="card card-hover stack-sm">
              <div className="row" style={{ flexWrap: "nowrap" }}>
                <div className="avatar">{c.displayName.slice(0, 2).toUpperCase()}</div>
                <div style={{ minWidth: 0 }}>
                  <div className="row" style={{ gap: 6 }}>
                    <strong>{c.displayName}</strong>
                    <span className="badge badge-jade">✓ {t("verified")}</span>
                  </div>
                  <div className="muted" style={{ fontSize: "0.82rem" }}>
                    {c.district} · {t("yearsExp", { years: c.yearsExperience })}
                  </div>
                </div>
              </div>
              <p style={{ margin: 0, fontSize: "0.92rem", color: "var(--ink-soft)" }}>{c.headline}</p>
              <div className="row" style={{ gap: 6 }}>
                {c.skills.slice(0, 5).map((s) => (
                  <span key={s} className="tag">
                    {s}
                  </span>
                ))}
              </div>
              <div className="row-between muted" style={{ marginTop: "auto", paddingTop: 8 }}>
                <span>
                  ★ {c.ratingCount > 0 ? `${c.ratingAvg.toFixed(1)} (${c.ratingCount})` : t("noReviews")}
                </span>
                <span>{t("upcomingSlots", { count: c._count.slots })}</span>
              </div>
              <Link href={`/coaches/${c.id}`} className="btn btn-primary btn-full btn-sm">
                {t("viewProfile")}
              </Link>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
