import "server-only";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { saveUpload } from "@/lib/files";
import { audit } from "@/lib/audit";
import { getSettings } from "@/lib/settings";
import { creditCredits } from "./booking";

/* ------------------------------------------------------------------ */
/* Credit top-up purchases (FPS / PayMe receipt -> admin approval)    */
/* ------------------------------------------------------------------ */

export const createPurchaseSchema = z.object({
  packageId: z.string().min(1),
  method: z.enum(["FPS", "PAYME"]),
  reference: z.string().trim().max(120).default(""),
});

export async function createCreditPurchase(
  userId: string,
  input: z.input<typeof createPurchaseSchema>,
  receiptFile: File | null | undefined,
) {
  const data = createPurchaseSchema.parse(input);
  const pkg = await prisma.creditPackage.findUnique({ where: { id: data.packageId } });
  if (!pkg || !pkg.active) throw new AppError("notFound", 404);

  return prisma.$transaction(async (tx) => {
    const file = await saveUpload(receiptFile, userId, "RECEIPT", tx);
    return tx.creditPurchase.create({
      data: {
        userId,
        packageId: pkg.id,
        credits: pkg.credits,
        amountHkd: pkg.priceHkd,
        method: data.method,
        reference: data.reference,
        receiptFileId: file.id,
      },
    });
  });
}

/**
 * Admin approves or rejects a receipt.
 * Uses a conditional `status = 'PENDING'` update so two admins (or double-clicks)
 * can never credit the same purchase twice.
 */
export async function reviewCreditPurchase(
  adminId: string,
  purchaseId: string,
  decision: "APPROVED" | "REJECTED",
  note = "",
) {
  return prisma.$transaction(async (tx) => {
    const purchase = await tx.creditPurchase.findUnique({ where: { id: purchaseId } });
    if (!purchase) throw new AppError("notFound", 404);

    const updated = await tx.creditPurchase.updateMany({
      where: { id: purchaseId, status: "PENDING" },
      data: {
        status: decision,
        reviewNote: note.trim().slice(0, 500) || null,
        reviewedById: adminId,
        reviewedAt: new Date(),
      },
    });
    if (updated.count !== 1) throw new AppError("alreadyProcessed");

    if (decision === "APPROVED") {
      await creditCredits(
        tx,
        purchase.userId,
        purchase.credits,
        "PURCHASE",
        purchase.id,
        `${purchase.method} ${purchase.reference}`.trim(),
      );
    }

    await audit(tx, adminId, `purchase.${decision.toLowerCase()}`, "CreditPurchase", purchaseId, {
      userId: purchase.userId,
      credits: purchase.credits,
      amountHkd: purchase.amountHkd,
    });
  });
}

/* ------------------------------------------------------------------ */
/* Coach payout requests                                              */
/* ------------------------------------------------------------------ */

export const payoutSchema = z.object({
  credits: z.coerce.number().int().min(1),
  method: z.enum(["FPS", "PAYME"]),
  accountInfo: z.string().trim().min(3).max(200),
});

/**
 * Reserves coach earnings immediately with a conditional decrement so
 * concurrent requests cannot overdraw `earningsBalance`.
 */
export async function requestPayout(coachId: string, input: z.input<typeof payoutSchema>) {
  const data = payoutSchema.parse(input);
  const settings = await getSettings();
  if (data.credits < settings.minPayoutCredits) throw new AppError("invalidInput");

  return prisma.$transaction(async (tx) => {
    const coach = await tx.coachProfile.findUnique({ where: { id: coachId } });
    if (!coach) throw new AppError("notFound", 404);
    if (coach.status !== "APPROVED") throw new AppError("coachNotApproved");

    const dec = await tx.coachProfile.updateMany({
      where: { id: coachId, earningsBalance: { gte: data.credits } },
      data: { earningsBalance: { decrement: data.credits } },
    });
    if (dec.count !== 1) throw new AppError("insufficientEarnings");

    return tx.payoutRequest.create({
      data: {
        coachId,
        credits: data.credits,
        amountHkd: data.credits * settings.hkdPerCredit * 100, // stored in HKD cents
        method: data.method,
        accountInfo: data.accountInfo,
      },
    });
  });
}

/**
 * Admin marks payout as PAID (after transferring via FPS/PayMe) or REJECTED
 * (which atomically returns the reserved credits to the coach's earningsBalance).
 */
export async function reviewPayout(
  adminId: string,
  payoutId: string,
  decision: "PAID" | "REJECTED",
  note = "",
) {
  return prisma.$transaction(async (tx) => {
    const payout = await tx.payoutRequest.findUnique({ where: { id: payoutId } });
    if (!payout) throw new AppError("notFound", 404);

    const updated = await tx.payoutRequest.updateMany({
      where: { id: payoutId, status: "PENDING" },
      data: {
        status: decision,
        reviewNote: note.trim().slice(0, 500) || null,
        reviewedById: adminId,
        reviewedAt: new Date(),
      },
    });
    if (updated.count !== 1) throw new AppError("alreadyProcessed");

    if (decision === "REJECTED") {
      await tx.coachProfile.update({
        where: { id: payout.coachId },
        data: { earningsBalance: { increment: payout.credits } },
      });
    }

    await audit(tx, adminId, `payout.${decision.toLowerCase()}`, "PayoutRequest", payoutId, {
      coachId: payout.coachId,
      credits: payout.credits,
      amountHkd: payout.amountHkd,
    });
  });
}
