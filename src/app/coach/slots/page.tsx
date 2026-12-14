import { getLocale, getTranslations } from "next-intl/server";
import { prisma } from "@/lib/db";
import { requirePageUser } from "@/lib/session";
import { formatTimeRange } from "@/lib/format";
import { CreateSlotForm, CancelSlotButton } from "./SlotForms";

export const dynamic = "force-dynamic";

export default async function CoachSlotsPage() {
  const [user, locale, t] = await Promise.all([
    requirePageUser("COACH"),
    getLocale(),
    getTranslations("coach"),
  ]);

  const profile = await prisma.coachProfile.findUniqueOrThrow({
    where: { userId: user.id },
    include: {
      slots: {
        where: { startsAt: { gte: new Date(Date.now() - 24 * 3600_000) } },
        orderBy: { startsAt: "asc" },
        take: 60,
      },
    },
  });

  return (
    <div className="stack" style={{ gap: 22 }}>
      <h1>{t("slotsTitle")}</h1>

      {profile.status !== "APPROVED" ? (
        <div className="alert alert-info">{t(`statusBanner.${profile.status}`)}</div>
      ) : (
        <div className="card stack">
          <h2>{t("createSlot")}</h2>
          <CreateSlotForm defaultSkills={profile.skills} />
        </div>
      )}

      <div className="stack-sm">
        {profile.slots.map((s) => (
          <div key={s.id} className="card row-between">
            <div>
              <strong>{s.skill}</strong> ·{" "}
              <span>{formatTimeRange(s.startsAt, s.endsAt, locale)}</span>
              <div className="muted">
                ◈ {s.priceCredits} · {s.bookedCount}/{s.capacity} booked · {s.mode}{" "}
                {s.locationNote ? `· ${s.locationNote}` : ""}
              </div>
            </div>
            <div className="row">
              <span className={`badge ${s.status === "OPEN" ? "badge-jade" : "badge-neutral"}`}>
                {s.status}
              </span>
              {s.status === "OPEN" && s.endsAt > new Date() && <CancelSlotButton slotId={s.id} />}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
