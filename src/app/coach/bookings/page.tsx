import { getLocale, getTranslations } from "next-intl/server";
import { prisma } from "@/lib/db";
import { requirePageUser } from "@/lib/session";
import { formatTimeRange } from "@/lib/format";
import { CompleteBookingControls } from "./CompleteControls";

export const dynamic = "force-dynamic";

export default async function CoachBookingsPage() {
  const [user, locale, t, tBook] = await Promise.all([
    requirePageUser("COACH"),
    getLocale(),
    getTranslations("coach"),
    getTranslations("bookings"),
  ]);

  const bookings = await prisma.booking.findMany({
    where: { slot: { coach: { userId: user.id } } },
    orderBy: { slot: { startsAt: "desc" } },
    take: 60,
    include: {
      student: { select: { name: true, email: true } },
      slot: true,
    },
  });

  return (
    <div className="stack">
      <h1>{t("bookingsTitle")}</h1>
      {bookings.length === 0 ? (
        <div className="card muted">—</div>
      ) : (
        <div className="stack-sm">
          {bookings.map((b) => {
            const canSettle = b.status === "CONFIRMED" && b.slot.startsAt <= new Date();
            return (
              <div key={b.id} className="card stack-sm">
                <div className="row-between">
                  <div>
                    <strong>{b.student.name}</strong>{" "}
                    <span className="muted">({b.student.email}) · {b.slot.skill}</span>
                  </div>
                  <span className="badge badge-neutral">{tBook(`status.${b.status}`)}</span>
                </div>
                <div style={{ fontWeight: 600 }}>
                  {formatTimeRange(b.slot.startsAt, b.slot.endsAt, locale)}
                </div>
                <div className="muted">
                  ◈ {b.priceCredits} {b.note ? `· Note: ${b.note}` : ""}
                </div>
                {canSettle && <CompleteBookingControls bookingId={b.id} />}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
