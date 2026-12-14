import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { formatTimeRange, formatDateTime } from "@/lib/format";
import { startChatAction } from "@/server/actions/student";
import { BookSlotForm } from "./BookSlotForm";

export const dynamic = "force-dynamic";

export default async function CoachDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id }, locale, t, user, settings] = await Promise.all([
    params,
    getLocale(),
    getTranslations("coaches"),
    getCurrentUser(),
    getSettings(),
  ]);

  const coach = await prisma.coachProfile.findUnique({
    where: { id },
    // Explicit public projection: qualification documents & internal notes are NEVER selected.
    select: {
      id: true,
      userId: true,
      displayName: true,
      headline: true,
      bio: true,
      skills: true,
      languages: true,
      district: true,
      yearsExperience: true,
      status: true,
      ratingAvg: true,
      ratingCount: true,
      slots: {
        where: { status: "OPEN", startsAt: { gt: new Date() } },
        orderBy: { startsAt: "asc" },
        select: {
          id: true,
          startsAt: true,
          endsAt: true,
          skill: true,
          priceCredits: true,
          capacity: true,
          bookedCount: true,
          mode: true,
          locationNote: true,
        },
      },
      reviews: {
        orderBy: { createdAt: "desc" },
        take: 20,
        select: {
          id: true,
          rating: true,
          comment: true,
          createdAt: true,
          student: { select: { name: true } },
        },
      },
    },
  });

  if (!coach || coach.status !== "APPROVED") notFound();

  return (
    <div className="stack" style={{ gap: 24 }}>
      <div className="card stack">
        <div className="row-between">
          <div className="row" style={{ flexWrap: "nowrap", gap: 14 }}>
            <div className="avatar" style={{ width: 60, height: 60, fontSize: "1.25rem" }}>
              {coach.displayName.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <div className="row" style={{ gap: 8 }}>
                <h1 style={{ fontSize: "1.6rem" }}>{coach.displayName}</h1>
                <span className="badge badge-jade">✓ {t("verified")}</span>
              </div>
              <div className="muted">
                {coach.district} · {t("yearsExp", { years: coach.yearsExperience })} · ★{" "}
                {coach.ratingCount > 0
                  ? `${coach.ratingAvg.toFixed(1)} (${t("reviews", { count: coach.ratingCount })})`
                  : t("noReviews")}
              </div>
            </div>
          </div>

          {user?.role === "STUDENT" && (
            <form action={startChatAction}>
              <input type="hidden" name="coachId" value={coach.id} />
              <button type="submit" className="btn btn-outline">
                ✉ {t("messageCoach")}
              </button>
            </form>
          )}
        </div>

        <p style={{ margin: 0, fontWeight: 600 }}>{coach.headline}</p>
        <p style={{ margin: 0, whiteSpace: "pre-line", color: "var(--ink-soft)" }}>{coach.bio}</p>

        <div className="row" style={{ gap: 20 }}>
          <div>
            <div className="muted" style={{ fontSize: "0.8rem", marginBottom: 6 }}>
              {t("skills")}
            </div>
            <div className="row" style={{ gap: 6 }}>
              {coach.skills.map((s) => (
                <span key={s} className="tag">
                  {s}
                </span>
              ))}
            </div>
          </div>
          {coach.languages.length > 0 && (
            <div>
              <div className="muted" style={{ fontSize: "0.8rem", marginBottom: 6 }}>
                {t("languages")}
              </div>
              <div className="row" style={{ gap: 6 }}>
                {coach.languages.map((l) => (
                  <span key={l} className="tag">
                    {l}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <section className="stack">
        <div className="row-between">
          <h2 style={{ margin: 0 }}>{t("availableSlots")}</h2>
          <span className="muted">{t("policyNote", { hours: settings.cancellationHours })}</span>
        </div>

        {coach.slots.length === 0 ? (
          <div className="card muted">{t("noSlots")}</div>
        ) : (
          <div className="grid-2">
            {coach.slots.map((s) => {
              const seatsLeft = s.capacity - s.bookedCount;
              return (
                <div key={s.id} className="card stack-sm">
                  <div className="row-between">
                    <strong>{s.skill}</strong>
                    <span className="badge badge-amber">
                      ◈ {s.priceCredits} {t("creditsUnit")}
                    </span>
                  </div>
                  <div style={{ fontWeight: 600 }}>{formatTimeRange(s.startsAt, s.endsAt, locale)}</div>
                  <div className="row muted" style={{ fontSize: "0.85rem" }}>
                    <span className="badge badge-neutral">
                      {s.mode === "ONLINE" ? t("modeOnline") : t("modeInPerson")}
                    </span>
                    {s.locationNote && <span>{s.locationNote}</span>}
                    <span>
                      · {seatsLeft > 0 ? t("seatsLeft", { count: seatsLeft }) : t("full")}
                    </span>
                  </div>
                  <div style={{ paddingTop: 4 }}>
                    {!user ? (
                      <Link href="/login" className="btn btn-outline btn-sm">
                        {t("loginToBook")}
                      </Link>
                    ) : user.role !== "STUDENT" ? (
                      <span className="muted">{t("studentOnly")}</span>
                    ) : (
                      <BookSlotForm
                        slotId={s.id}
                        priceCredits={s.priceCredits}
                        disabled={seatsLeft <= 0}
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="stack">
        <h2 style={{ margin: 0 }}>{t("reviewsTitle")}</h2>
        {coach.reviews.length === 0 ? (
          <div className="card muted">{t("noReviews")}</div>
        ) : (
          <div className="stack-sm">
            {coach.reviews.map((r) => (
              <div key={r.id} className="card stack-sm">
                <div className="row-between">
                  <strong>{r.student.name}</strong>
                  <span className="muted">
                    {"★".repeat(r.rating)}
                    {"☆".repeat(5 - r.rating)} · {formatDateTime(r.createdAt, locale)}
                  </span>
                </div>
                {r.comment && <p style={{ margin: 0, color: "var(--ink-soft)" }}>{r.comment}</p>}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
