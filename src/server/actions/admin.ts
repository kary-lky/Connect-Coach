"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/session";
import { runAction } from "@/lib/action";
import { reviewCoachProfile } from "@/server/services/coach";
import { reviewCreditPurchase, reviewPayout } from "@/server/services/payments";
import {
  setUserStatus,
  adjustUserCredits,
  updateSettings,
  createPackage,
  togglePackage,
} from "@/server/services/admin";
import type { ActionResult } from "@/lib/errors";

export async function reviewCoachAction(
  _prev: ActionResult | null,
  fd: FormData,
): Promise<ActionResult> {
  const res = await runAction(async () => {
    const admin = await requireUser("ADMIN");
    const decision = String(fd.get("decision") ?? "") as "APPROVED" | "REJECTED" | "SUSPENDED";
    if (!["APPROVED", "REJECTED", "SUSPENDED"].includes(decision)) throw new Error("bad decision");
    await reviewCoachProfile(
      admin.id,
      String(fd.get("coachId") ?? ""),
      decision,
      String(fd.get("note") ?? ""),
    );
  });
  if (res.ok) {
    revalidatePath("/admin/coaches");
    revalidatePath("/admin");
    revalidatePath("/coaches");
  }
  return res;
}

export async function reviewPurchaseAction(
  _prev: ActionResult | null,
  fd: FormData,
): Promise<ActionResult> {
  const res = await runAction(async () => {
    const admin = await requireUser("ADMIN");
    const decision = String(fd.get("decision") ?? "") === "APPROVED" ? "APPROVED" : "REJECTED";
    await reviewCreditPurchase(
      admin.id,
      String(fd.get("purchaseId") ?? ""),
      decision,
      String(fd.get("note") ?? ""),
    );
  });
  if (res.ok) {
    revalidatePath("/admin/purchases");
    revalidatePath("/admin");
  }
  return res;
}

export async function reviewPayoutAction(
  _prev: ActionResult | null,
  fd: FormData,
): Promise<ActionResult> {
  const res = await runAction(async () => {
    const admin = await requireUser("ADMIN");
    const decision = String(fd.get("decision") ?? "") === "PAID" ? "PAID" : "REJECTED";
    await reviewPayout(
      admin.id,
      String(fd.get("payoutId") ?? ""),
      decision,
      String(fd.get("note") ?? ""),
    );
  });
  if (res.ok) {
    revalidatePath("/admin/payouts");
    revalidatePath("/admin");
  }
  return res;
}

export async function setUserStatusAction(
  _prev: ActionResult | null,
  fd: FormData,
): Promise<ActionResult> {
  const res = await runAction(async () => {
    const admin = await requireUser("ADMIN");
    const status = String(fd.get("status") ?? "") === "FROZEN" ? "FROZEN" : "ACTIVE";
    await setUserStatus(admin.id, String(fd.get("userId") ?? ""), status);
  });
  if (res.ok) revalidatePath("/admin/users");
  return res;
}

export async function adjustCreditsAction(
  _prev: ActionResult | null,
  fd: FormData,
): Promise<ActionResult> {
  const res = await runAction(async () => {
    const admin = await requireUser("ADMIN");
    await adjustUserCredits(
      admin.id,
      String(fd.get("userId") ?? ""),
      Number(fd.get("delta")),
      String(fd.get("note") ?? ""),
    );
  });
  if (res.ok) revalidatePath("/admin/users");
  return res;
}

export async function updateSettingsAction(
  _prev: ActionResult | null,
  fd: FormData,
): Promise<ActionResult> {
  const res = await runAction(async () => {
    const admin = await requireUser("ADMIN");
    await updateSettings(admin.id, {
      platformFeePercent: Number(fd.get("platformFeePercent")),
      hkdPerCredit: Number(fd.get("hkdPerCredit")),
      cancellationHours: Number(fd.get("cancellationHours")),
      minPayoutCredits: Number(fd.get("minPayoutCredits")),
    });
  });
  if (res.ok) revalidatePath("/admin/settings");
  return res;
}

export async function createPackageAction(
  _prev: ActionResult | null,
  fd: FormData,
): Promise<ActionResult> {
  const res = await runAction(async () => {
    const admin = await requireUser("ADMIN");
    await createPackage(admin.id, {
      nameEn: String(fd.get("nameEn") ?? ""),
      nameZh: String(fd.get("nameZh") ?? ""),
      credits: Number(fd.get("credits")),
      priceHkd: Math.round(Number(fd.get("priceHkdDollars")) * 100),
      active: true,
      sortOrder: Number(fd.get("sortOrder") ?? 10),
    });
  });
  if (res.ok) {
    revalidatePath("/admin/settings");
    revalidatePath("/credits");
  }
  return res;
}

export async function togglePackageAction(fd: FormData) {
  const admin = await requireUser("ADMIN");
  await togglePackage(
    admin.id,
    String(fd.get("packageId") ?? ""),
    String(fd.get("active")) === "true",
  );
  revalidatePath("/admin/settings");
  revalidatePath("/credits");
}
