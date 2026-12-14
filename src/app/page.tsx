import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [t, tCoach, user, featured] = await Promise.all([
    getTranslations("home"),
    getTranslations("coaches"),
    getCurrentUser(),
    prisma.coachProfile.findMany({
      where: { status: "APPROVED" },
      orderBy: [{ ratingAvg: "desc" }, { ratingCount: "desc" }],
      take: 3,
      // Explicitly select only public display fields — never qualificationDocs or reviewNote.
      select: {
        id: true,
        displayName: true,
        headline: true,
        skills: true,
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
    }),
  ]);

  return (
    <div className="stack" style={{ gap: 36 }}>
      <section className="hero">
        <div className="hero-eyebrow">{t("eyebrow")}</div>
        <h1 className="hero-title">{t("title")}</h1>
        <p className="hero-sub">{t("subtitle")}</p>
        <div className="row">
          <Link href="/coaches" className="btn btn-primary">
            {t("ctaBrowse")}
          </Link>
          {!user && (
            <Link href="/register?role=COACH" className="btn btn-outline">
              {t("ctaCoach")}
            </Link>
          )}
        </div>
      </section>

      <section className="grid-3">
        <div className="card">
          <span className="badge badge-jade" style={{ marginBottom: 10 }}>
            01
          </span>
          <h3>{t("statVerified")}</h3>
          <p className="muted" style={{ margin: 0 }}>
            {t("statVerifiedDesc")}
          </p>
        </div>
        <div className="card">
          <span className="badge badge-amber" style={{ marginBottom: 10 }}>
            02
          </span>
          <h3>{t("statAtomic")}</h3>
          <p className="muted" style={{ margin: 0 }}>
            {t("statAtomicDesc")}
          </p>
        </div>
        <div className="card">
          <span className="badge badge-neutral" style={{ marginBottom: 10 }}>
            03
          </span>
          <h3>{t("statPwa")}</h3>
          <p className="muted" style={{ margin: 0 }}>
            {t("statPwaDesc")}
          </p>
        </div>
      </section>

      {featured.length > 0 && (
        <section className="stack">
          <div className="row-between">
            <h2 style={{ margin: 0 }}>{t("featuredTitle")}</h2>
            <Link href="/coaches" className="btn btn-ghost btn-sm">
              {t("featuredAll")} →
            </Link>
          </div>
          <div className="grid-3">
            {featured.map((c) => (
              <Link key={c.id} href={`/coaches/${c.id}`} className="card card-hover stack-sm">
                <div className="row" style={{ flexWrap: "nowrap" }}>
                  <div className="avatar">{c.displayName.slice(0, 2).toUpperCase()}</div>
                  <div style={{ minWidth: 0 }}>
                    <div className="row" style={{ gap: 6 }}>
                      <strong>{c.displayName}</strong>
                      <span className="badge badge-jade">✓ {tCoach("verified")}</span>
                    </div>
                    <div className="muted" style={{ fontSize: "0.82rem" }}>
                      {c.district} · {tCoach("yearsExp", { years: c.yearsExperience })}
                    </div>
                  </div>
                </div>
                <p style={{ margin: 0, fontSize: "0.92rem", color: "var(--ink-soft)" }}>
                  {c.headline}
                </p>
                <div className="row" style={{ gap: 6 }}>
                  {c.skills.slice(0, 4).map((s) => (
                    <span key={s} className="tag">
                      {s}
                    </span>
                  ))}
                </div>
                <div className="row-between muted" style={{ marginTop: "auto", paddingTop: 6 }}>
                  <span>
                    ★ {c.ratingCount > 0 ? `${c.ratingAvg.toFixed(1)} (${c.ratingCount})` : tCoach("noReviews")}
                  </span>
                  <span>{tCoach("upcomingSlots", { count: c._count.slots })}</span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="stack">
        <h2 style={{ margin: 0 }}>{t("howTitle")}</h2>
        <div className="grid-3">
          <div className="card">
            <h3>{t("step1Title")}</h3>
            <p className="muted" style={{ margin: 0 }}>
              {t("step1Desc")}
            </p>
          </div>
          <div className="card">
            <h3>{t("step2Title")}</h3>
            <p className="muted" style={{ margin: 0 }}>
              {t("step2Desc")}
            </p>
          </div>
          <div className="card">
            <h3>{t("step3Title")}</h3>
            <p className="muted" style={{ margin: 0 }}>
              {t("step3Desc")}
            </p>
          </div>
        </div>
      </section>

      <section className="card" style={{ background: "var(--ink)", color: "#faf8f5" }}>
        <div className="row-between">
          <div>
            <h3 style={{ color: "#faf8f5" }}>{t("installTitle")}</h3>
            <p style={{ margin: 0, opacity: 0.85, fontSize: "0.93rem" }}>{t("installDesc")}</p>
          </div>
          {!user && (
            <Link href="/register" className="btn btn-primary">
              {t("ctaStart")}
            </Link>
          )}
        </div>
      </section>
    </div>
  );
}
