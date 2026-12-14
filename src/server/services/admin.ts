import "server-only";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { audit } from "@/lib/audit";
import { SETTING_DEFAULTS, type SettingKey } from "@/lib/settings";
import { creditCredits, debitCredits } from "./booking";

export async function setUserStatus(
  adminId: string,
  targetUserId: string,
  status: "ACTIVE" | "FROZEN",
) {
  if (adminId === targetUserId && status === "FROZEN") throw new AppError("forbidden", 403);
  return prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { id: targetUserId } });
    if (!user) throw new AppError("notFound", 404);
    await tx.user.update({
      where: { id: targetUserId },
      data: {
        status,
        // Bump sessionVersion on freeze so active sessions are rejected immediately.
        ...(status === "FROZEN" ? { sessionVersion: { increment: 1 } } : {}),
      },
    });
    await audit(tx, adminId, `user.${status.toLowerCase()}`, "User", targetUserId);
  });
}

export async function adjustUserCredits(
  adminId: string,
  targetUserId: string,
  delta: number,
  note: string,
) {
  const cleanDelta = z.coerce.number().int().min(-10000).max(10000).parse(delta);
  const cleanNote = z.string().trim().min(2).max(200).parse(note);
  if (cleanDelta === 0) throw new AppError("invalidInput");

  return prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { id: targetUserId } });
    if (!user) throw new AppError("notFound", 404);
    if (cleanDelta > 0) {
      await creditCredits(tx, targetUserId, cleanDelta, "ADJUSTMENT", adminId, cleanNote);
    } else {
      await debitCredits(tx, targetUserId, -cleanDelta, "ADJUSTMENT", adminId, cleanNote);
    }
    await audit(tx, adminId, "user.credit_adjust", "User", targetUserId, {
      delta: cleanDelta,
      note: cleanNote,
    });
  });
}

export const settingsInputSchema = z.object({
  platformFeePercent: z.coerce.number().int().min(0).max(50),
  hkdPerCredit: z.coerce.number().int().min(1).max(1000),
  cancellationHours: z.coerce.number().int().min(0).max(168),
  minPayoutCredits: z.coerce.number().int().min(1).max(10000),
});

export async function updateSettings(
  adminId: string,
  input: z.input<typeof settingsInputSchema>,
) {
  const data = settingsInputSchema.parse(input);
  await prisma.$transaction(async (tx) => {
    for (const key of Object.keys(SETTING_DEFAULTS) as SettingKey[]) {
      await tx.setting.upsert({
        where: { key },
        update: { value: String(data[key]) },
        create: { key, value: String(data[key]) },
      });
    }
    await audit(tx, adminId, "settings.update", "Setting", "platform", data);
  });
}

export const packageSchema = z.object({
  nameEn: z.string().trim().min(2).max(60),
  nameZh: z.string().trim().min(2).max(60),
  credits: z.coerce.number().int().min(1).max(10000),
  priceHkd: z.coerce.number().int().min(100).max(10_000_000), // HKD cents
  active: z.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).max(100).default(0),
});

export async function createPackage(adminId: string, input: z.input<typeof packageSchema>) {
  const data = packageSchema.parse(input);
  return prisma.$transaction(async (tx) => {
    const pkg = await tx.creditPackage.create({ data });
    await audit(tx, adminId, "package.create", "CreditPackage", pkg.id, data);
    return pkg;
  });
}

export async function togglePackage(adminId: string, packageId: string, active: boolean) {
  await prisma.$transaction(async (tx) => {
    await tx.creditPackage.update({ where: { id: packageId }, data: { active } });
    await audit(tx, adminId, "package.toggle", "CreditPackage", packageId, { active });
  });
}
