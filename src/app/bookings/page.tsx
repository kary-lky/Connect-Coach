import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { prisma } from "@/lib/db";
import { requirePageUser } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { formatTimeRange } from "@/lib/format";
import { CancelBookingButton, ReviewBookingForm } from "./BookingActions";

export const dynamic = "force-dynamic";

export default async function StudentBookingsPage() {
  const [user, locale, t, tNav, tCoaches, settings] = await Promise.all([
    requirePageUser("STUDENT"),
    getLocale(),
    getTranslations("bookings"),
    getTranslations("nav"),
    getTranslations("coaches"),
    getSettings(),
  ]);

  const bookings = await prisma.booking.findMany({
    where: { studentId: user.id },
    orderBy: { createdAt: "desc" },
    include: {
      slot: {
        include: {
          coach: { select: { id: true, displayName: true } },
        },
      },
      review: { select: { id: true, rating: true } },
    },
  });

  const badgeClass = (s: string) =>
    s === "CONFIRMED" || s === "COMPLETED"
      ? "badge-jade"
      : s.startsWith("CANCELLED")
        ? "badge-neutral"
        : "badge-danger";

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h1>{t("title")}</h1>
          <p className="subtitle">{t("subtitle")}</p>
        </div>
        <Link href="/coaches" className="btn btn-primary btn-sm">
          + {tNav("coaches")}
        </Link>
      </div>

      {bookings.length === 0 ? (
        <div className="card muted" style={{ textAlign: "center", padding: 36 }}>
          {t("empty")}
        </div>
      ) : (
        <div className="stack-sm">
          {bookings.map((b) => {
            const canCancel = b.status === "CONFIRMED" && b.slot.startsAt > new Date();
            const canReview = b.status === "COMPLETED" && !b.review;
            const modeLabel =
              b.slot.mode === "ONLINE" ? tCoaches("modeOnline") : tCoaches("modeInPerson");
            return (
              <div key={b.id} className="card stack-sm">
                <div className="row-between">
                  <div>
                    <Link href={`/coaches/${b.slot.coach.id}`} style={{ fontWeight: 700 }}>
                      {b.slot.coach.displayName}
                    </Link>{" "}
                    <span className="muted">· {b.slot.skill}</span>
                  </div>
                  <span className={`badge ${badgeClass(b.status)}`}>{t(`status.${b.status}`)}</span>
                </div>
                <div style={{ fontWeight: 600 }}>
                  {formatTimeRange(b.slot.startsAt, b.slot.endsAt, locale)}
                </div>
                <div className="muted">
                  ◈ {b.priceCredits} {tCoaches("creditsUnit")} · {modeLabel}{" "}
                  {b.slot.locationNote ? `· ${b.slot.locationNote}` : ""}
                  {b.refundedCredits > 0 ? ` · +${b.refundedCredits}` : ""}
                </div>
                {b.note && <div className="muted">Note: {b.note}</div>}
                {canCancel && (
                  <CancelBookingButton
                    bookingId={b.id}
                    cancellationHours={settings.cancellationHours}
                  />
                )}
                {canReview && <ReviewBookingForm bookingId={b.id} />}
                {b.review && (
                  <span className="badge badge-jade" style={{ width: "fit-content" }}>
                    ★ {b.review.rating}/5 · {t("reviewed")}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
