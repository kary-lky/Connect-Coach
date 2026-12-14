"use server";

import { revalidatePath } from "next/cache";
import { requireCoach } from "@/lib/session";
import { runAction } from "@/lib/action";
import { rateLimit } from "@/lib/rate-limit";
import {
  updateCoachProfile,
  addCoachDocument,
  deleteCoachDocument,
  submitCoachForVerification,
} from "@/server/services/coach";
import { createSlots, cancelSlot, completeBooking } from "@/server/services/booking";
import { requestPayout } from "@/server/services/payments";
import type { ActionResult } from "@/lib/errors";

export async function updateCoachProfileAction(
  _prev: ActionResult | null,
  fd: FormData,
): Promise<ActionResult> {
  const res = await runAction(async () => {
    const coach = await requireCoach();
    const splitList = (raw: FormDataEntryValue | null) =>
      String(raw ?? "")
        .split(/[,，\n]/)
        .map((s) => s.trim())
        .filter(Boolean);

    await updateCoachProfile(coach.coachProfileId, {
      displayName: String(fd.get("displayName") ?? ""),
      headline: String(fd.get("headline") ?? ""),
      bio: String(fd.get("bio") ?? ""),
      skills: splitList(fd.get("skills")),
      languages: splitList(fd.get("languages")),
      district: String(fd.get("district") ?? ""),
      yearsExperience: Number(fd.get("yearsExperience") ?? 0),
    });
  });
  if (res.ok) {
    revalidatePath("/coach/profile");
    revalidatePath("/coach");
    revalidatePath("/coaches");
  }
  return res;
}

export async function uploadCoachDocAction(
  _prev: ActionResult | null,
  fd: FormData,
): Promise<ActionResult> {
  const res = await runAction(async () => {
    const coach = await requireCoach();
    await rateLimit(`upload:${coach.id}`, 15, 3600);
    await addCoachDocument(
      coach.id,
      coach.coachProfileId,
      String(fd.get("title") ?? ""),
      fd.get("file") as File | null,
    );
  });
  if (res.ok) revalidatePath("/coach/profile");
  return res;
}

export async function deleteCoachDocAction(fd: FormData) {
  const coach = await requireCoach();
  await deleteCoachDocument(coach.coachProfileId, String(fd.get("docId") ?? ""));
  revalidatePath("/coach/profile");
}

export async function submitVerificationAction(
  _prev: ActionResult | null,
): Promise<ActionResult> {
  const res = await runAction(async () => {
    const coach = await requireCoach();
    await submitCoachForVerification(coach.coachProfileId);
  });
  if (res.ok) {
    revalidatePath("/coach/profile");
    revalidatePath("/coach");
    revalidatePath("/admin/coaches");
  }
  return res;
}

export async function createSlotsAction(
  _prev: ActionResult<number> | null,
  fd: FormData,
): Promise<ActionResult<number>> {
  const res = await runAction(async () => {
    const coach = await requireCoach();
    // Parse HK local datetime (UTC+8) cleanly if no offset is supplied.
    const rawStart = String(fd.get("startsAt") ?? "");
    const startsAt = rawStart.includes("Z") || rawStart.includes("+") ? rawStart : `${rawStart}+08:00`;
    return createSlots(coach.coachProfileId, {
      startsAt,
      durationMin: Number(fd.get("durationMin") ?? 60),
      skill: String(fd.get("skill") ?? ""),
      priceCredits: Number(fd.get("priceCredits") ?? 20),
      capacity: Number(fd.get("capacity") ?? 1),
      mode: String(fd.get("mode") ?? "ONLINE") as "ONLINE" | "IN_PERSON",
      locationNote: String(fd.get("locationNote") ?? ""),
      repeatWeeks: Number(fd.get("repeatWeeks") ?? 1),
    });
  });
  if (res.ok) {
    revalidatePath("/coach/slots");
    revalidatePath("/coaches");
  }
  return res;
}

export async function cancelSlotAction(
  _prev: ActionResult | null,
  fd: FormData,
): Promise<ActionResult> {
  const res = await runAction(async () => {
    const coach = await requireCoach();
    await cancelSlot(coach.coachProfileId, String(fd.get("slotId") ?? ""));
  });
  if (res.ok) {
    revalidatePath("/coach/slots");
    revalidatePath("/coach/bookings");
    revalidatePath("/coaches");
  }
  return res;
}

export async function completeBookingAction(
  _prev: ActionResult | null,
  fd: FormData,
): Promise<ActionResult> {
  const res = await runAction(async () => {
    const coach = await requireCoach();
    const outcome = String(fd.get("outcome") ?? "COMPLETED") === "NO_SHOW" ? "NO_SHOW" : "COMPLETED";
    await completeBooking(coach.coachProfileId, String(fd.get("bookingId") ?? ""), outcome);
  });
  if (res.ok) {
    revalidatePath("/coach/bookings");
    revalidatePath("/coach/earnings");
    revalidatePath("/coach");
  }
  return res;
}

export async function requestPayoutAction(
  _prev: ActionResult | null,
  fd: FormData,
): Promise<ActionResult> {
  const res = await runAction(async () => {
    const coach = await requireCoach();
    await requestPayout(coach.coachProfileId, {
      credits: Number(fd.get("credits")),
      method: String(fd.get("method") ?? "FPS") as "FPS" | "PAYME",
      accountInfo: String(fd.get("accountInfo") ?? ""),
    });
  });
  if (res.ok) {
    revalidatePath("/coach/earnings");
    revalidatePath("/admin/payouts");
  }
  return res;
}
