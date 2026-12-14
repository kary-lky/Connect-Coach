"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/session";
import { runAction } from "@/lib/action";
import { rateLimit } from "@/lib/rate-limit";
import { bookSlot, cancelBookingByStudent, reviewBooking } from "@/server/services/booking";
import { createCreditPurchase } from "@/server/services/payments";
import { startOrGetConversation } from "@/server/services/chat";
import type { ActionResult } from "@/lib/errors";

export async function bookSlotAction(
  _prev: ActionResult | null,
  fd: FormData,
): Promise<ActionResult> {
  const res = await runAction(async () => {
    const user = await requireUser("STUDENT");
    await rateLimit(`book:${user.id}`, 20, 600);
    const slotId = String(fd.get("slotId") ?? "");
    const note = String(fd.get("note") ?? "");
    await bookSlot(user.id, slotId, note);
  });
  if (res.ok) {
    revalidatePath("/coaches");
    revalidatePath("/bookings");
    revalidatePath("/credits");
  }
  return res;
}

export async function cancelBookingAction(
  _prev: ActionResult<{ refund: number }> | null,
  fd: FormData,
): Promise<ActionResult<{ refund: number }>> {
  const res = await runAction(async () => {
    const user = await requireUser("STUDENT");
    const bookingId = String(fd.get("bookingId") ?? "");
    return cancelBookingByStudent(user.id, bookingId);
  });
  if (res.ok) {
    revalidatePath("/bookings");
    revalidatePath("/credits");
  }
  return res;
}

export async function reviewBookingAction(
  _prev: ActionResult | null,
  fd: FormData,
): Promise<ActionResult> {
  const res = await runAction(async () => {
    const user = await requireUser("STUDENT");
    await reviewBooking(user.id, String(fd.get("bookingId") ?? ""), {
      rating: Number(fd.get("rating")),
      comment: String(fd.get("comment") ?? ""),
    });
  });
  if (res.ok) {
    revalidatePath("/bookings");
    revalidatePath("/coaches");
  }
  return res;
}

export async function createPurchaseAction(
  _prev: ActionResult | null,
  fd: FormData,
): Promise<ActionResult> {
  const res = await runAction(async () => {
    const user = await requireUser("STUDENT");
    await rateLimit(`purchase:${user.id}`, 10, 3600);
    await createCreditPurchase(
      user.id,
      {
        packageId: String(fd.get("packageId") ?? ""),
        method: String(fd.get("method") ?? "") as "FPS" | "PAYME",
        reference: String(fd.get("reference") ?? ""),
      },
      fd.get("receipt") as File | null,
    );
  });
  if (res.ok) {
    revalidatePath("/credits");
    revalidatePath("/admin/purchases");
  }
  return res;
}

export async function startChatAction(fd: FormData) {
  const user = await requireUser("STUDENT");
  const coachId = String(fd.get("coachId") ?? "");
  const conv = await startOrGetConversation(user.id, coachId);
  redirect(`/messages/${conv.id}`);
}
