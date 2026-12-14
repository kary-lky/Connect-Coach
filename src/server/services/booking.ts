import "server-only";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma, type Tx } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { getSettings } from "@/lib/settings";

/* ------------------------------------------------------------------ */
/* Credit ledger primitives – every balance change goes through here.  */
/* ------------------------------------------------------------------ */

/** Atomically debit credits; fails if the balance would go negative. */
export async function debitCredits(
  tx: Tx,
  userId: string,
  amount: number,
  type: "BOOKING" | "ADJUSTMENT",
  refId: string | null,
  note = "",
) {
  if (amount <= 0) return;
  const res = await tx.user.updateMany({
    where: { id: userId, creditBalance: { gte: amount } },
    data: { creditBalance: { decrement: amount } },
  });
  if (res.count !== 1) throw new AppError("insufficientCredits");
  const { creditBalance } = await tx.user.findUniqueOrThrow({
    where: { id: userId },
    select: { creditBalance: true },
  });
  await tx.creditLedger.create({
    data: { userId, delta: -amount, balanceAfter: creditBalance, type, refId, note },
  });
}

export async function creditCredits(
  tx: Tx,
  userId: string,
  amount: number,
  type: "PURCHASE" | "REFUND" | "ADJUSTMENT",
  refId: string | null,
  note = "",
) {
  if (amount <= 0) return;
  const { creditBalance } = await tx.user.update({
    where: { id: userId },
    data: { creditBalance: { increment: amount } },
    select: { creditBalance: true },
  });
  await tx.creditLedger.create({
    data: { userId, delta: amount, balanceAfter: creditBalance, type, refId, note },
  });
}

/* ------------------------------------------------------------------ */
/* Slots (coach availability)                                         */
/* ------------------------------------------------------------------ */

export const slotSchema = z
  .object({
    startsAt: z.coerce.date(),
    durationMin: z.coerce.number().int().min(15).max(480),
    skill: z.string().trim().min(1).max(60),
    priceCredits: z.coerce.number().int().min(0).max(10_000),
    capacity: z.coerce.number().int().min(1).max(50),
    mode: z.enum(["ONLINE", "IN_PERSON"]),
    locationNote: z.string().trim().max(200).default(""),
    repeatWeeks: z.coerce.number().int().min(1).max(12).default(1),
  })
  .refine((d) => d.startsAt.getTime() > Date.now() + 5 * 60_000, {
    path: ["startsAt"],
    message: "future",
  });

export async function createSlots(coachId: string, input: z.input<typeof slotSchema>) {
  const d = slotSchema.parse(input);
  const coach = await prisma.coachProfile.findUniqueOrThrow({ where: { id: coachId } });
  if (coach.status !== "APPROVED") throw new AppError("coachNotApproved");

  const WEEK = 7 * 24 * 3600_000;
  const rows = Array.from({ length: d.repeatWeeks }, (_, i) => {
    const startsAt = new Date(d.startsAt.getTime() + i * WEEK);
    return {
      coachId,
      startsAt,
      endsAt: new Date(startsAt.getTime() + d.durationMin * 60_000),
      skill: d.skill,
      priceCredits: d.priceCredits,
      capacity: d.capacity,
      mode: d.mode,
      locationNote: d.locationNote,
    };
  });

  return prisma.$transaction(async (tx) => {
    for (const r of rows) {
      const overlap = await tx.slot.findFirst({
        where: {
          coachId,
          status: "OPEN",
          startsAt: { lt: r.endsAt },
          endsAt: { gt: r.startsAt },
        },
        select: { id: true },
      });
      if (overlap) throw new AppError("slotOverlap");
    }
    await tx.slot.createMany({ data: rows });
    return rows.length;
  });
}

/** Coach cancels a slot: every active booking is cancelled with a full refund. */
export async function cancelSlot(coachId: string, slotId: string) {
  return prisma.$transaction(async (tx) => {
    const slot = await tx.slot.findUnique({ where: { id: slotId } });
    if (!slot || slot.coachId !== coachId) throw new AppError("notFound", 404);
    if (slot.status === "CANCELLED") return;
    if (slot.endsAt < new Date()) throw new AppError("bookingNotCancellable");

    const bookings = await tx.booking.findMany({
      where: { slotId, status: "CONFIRMED" },
    });
    for (const b of bookings) {
      const upd = await tx.booking.updateMany({
        where: { id: b.id, status: "CONFIRMED" },
        data: {
          status: "CANCELLED_BY_COACH",
          cancelledAt: new Date(),
          refundedCredits: b.priceCredits,
        },
      });
      if (upd.count === 1) {
        await creditCredits(tx, b.studentId, b.priceCredits, "REFUND", b.id, "coach_cancelled");
      }
    }
    await tx.slot.update({ where: { id: slotId }, data: { status: "CANCELLED", bookedCount: 0 } });
    return bookings.length;
  });
}

/* ------------------------------------------------------------------ */
/* Booking                                                            */
/* ------------------------------------------------------------------ */

/**
 * Books a slot for a student in ONE transaction:
 *  1. reserve a seat with a conditional increment (no overbooking under concurrency)
 *  2. debit credits with a conditional decrement (no double-spend)
 *  3. create booking (unique per student+slot) + ledger entry
 * Any failure rolls back all three.
 */
export async function bookSlot(studentId: string, slotId: string, note = "") {
  try {
    return await prisma.$transaction(async (tx) => {
      const slot = await tx.slot.findUnique({
        where: { id: slotId },
        include: { coach: { select: { userId: true, status: true } } },
      });
      if (!slot || slot.status !== "OPEN") throw new AppError("slotUnavailable");
      if (slot.coach.status !== "APPROVED") throw new AppError("slotUnavailable");
      if (slot.coach.userId === studentId) throw new AppError("cannotBookSelf");
      if (slot.startsAt <= new Date()) throw new AppError("slotInPast");

      const seat = await tx.$executeRaw`
        UPDATE "Slot" SET "bookedCount" = "bookedCount" + 1
        WHERE "id" = ${slotId} AND "status" = 'OPEN'
          AND "bookedCount" < "capacity" AND "startsAt" > NOW()`;
      if (seat !== 1) throw new AppError("slotFull");

      const booking = await tx.booking.create({
        data: {
          slotId,
          studentId,
          priceCredits: slot.priceCredits,
          note: note.slice(0, 500),
        },
      });
      await debitCredits(tx, studentId, slot.priceCredits, "BOOKING", booking.id);
      return booking;
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      throw new AppError("alreadyBooked");
    }
    throw e;
  }
}

/**
 * Student cancels. Full refund if at least `cancellationHours` before start,
 * otherwise no refund (policy is shown to the student before booking).
 */
export async function cancelBookingByStudent(studentId: string, bookingId: string) {
  const settings = await getSettings();
  return prisma.$transaction(async (tx) => {
    const b = await tx.booking.findUnique({ where: { id: bookingId }, include: { slot: true } });
    if (!b || b.studentId !== studentId) throw new AppError("notFound", 404);
    if (b.status !== "CONFIRMED" || b.slot.startsAt <= new Date()) {
      throw new AppError("bookingNotCancellable");
    }
    const hoursBefore = (b.slot.startsAt.getTime() - Date.now()) / 3600_000;
    const refund = hoursBefore >= settings.cancellationHours ? b.priceCredits : 0;

    const upd = await tx.booking.updateMany({
      where: { id: b.id, status: "CONFIRMED" },
      data: { status: "CANCELLED_BY_STUDENT", cancelledAt: new Date(), refundedCredits: refund },
    });
    if (upd.count !== 1) throw new AppError("bookingNotCancellable");
    await tx.$executeRaw`
      UPDATE "Slot" SET "bookedCount" = "bookedCount" - 1
      WHERE "id" = ${b.slotId} AND "bookedCount" > 0`;
    await creditCredits(tx, studentId, refund, "REFUND", b.id, "student_cancelled");
    return { refund };
  });
}

/**
 * Coach marks a session as COMPLETED or NO_SHOW (student absent) after it started.
 * Either way the coach earns the session price minus the platform fee.
 */
export async function completeBooking(
  coachId: string,
  bookingId: string,
  outcome: "COMPLETED" | "NO_SHOW",
) {
  const settings = await getSettings();
  return prisma.$transaction(async (tx) => {
    const b = await tx.booking.findUnique({ where: { id: bookingId }, include: { slot: true } });
    if (!b || b.slot.coachId !== coachId) throw new AppError("notFound", 404);
    if (b.status !== "CONFIRMED" || b.slot.startsAt > new Date()) {
      throw new AppError("bookingNotCompletable");
    }
    const upd = await tx.booking.updateMany({
      where: { id: b.id, status: "CONFIRMED" },
      data: { status: outcome, completedAt: new Date() },
    });
    if (upd.count !== 1) throw new AppError("bookingNotCompletable");

    const gross = b.priceCredits;
    const fee = Math.round((gross * settings.platformFeePercent) / 100);
    const net = gross - fee;
    await tx.coachEarning.create({
      data: { coachId, bookingId: b.id, grossCredits: gross, feeCredits: fee, netCredits: net },
    });
    await tx.coachProfile.update({
      where: { id: coachId },
      data: { earningsBalance: { increment: net } },
    });
    return { net, fee };
  });
}

export const reviewSchema = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().max(1000).default(""),
});

export async function reviewBooking(
  studentId: string,
  bookingId: string,
  input: z.input<typeof reviewSchema>,
) {
  const d = reviewSchema.parse(input);
  try {
    return await prisma.$transaction(async (tx) => {
      const b = await tx.booking.findUnique({ where: { id: bookingId }, include: { slot: true } });
      if (!b || b.studentId !== studentId) throw new AppError("notFound", 404);
      if (b.status !== "COMPLETED") throw new AppError("forbidden", 403);
      await tx.review.create({
        data: {
          bookingId,
          studentId,
          coachId: b.slot.coachId,
          rating: d.rating,
          comment: d.comment,
        },
      });
      const agg = await tx.review.aggregate({
        where: { coachId: b.slot.coachId },
        _avg: { rating: true },
        _count: true,
      });
      await tx.coachProfile.update({
        where: { id: b.slot.coachId },
        data: { ratingAvg: agg._avg.rating ?? 0, ratingCount: agg._count },
      });
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      throw new AppError("alreadyReviewed");
    }
    throw e;
  }
}
