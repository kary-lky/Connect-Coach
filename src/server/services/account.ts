import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { hashPassword, verifyPassword } from "@/lib/password";
import { sendMail } from "@/lib/mail";
import { audit } from "@/lib/audit";

export const passwordSchema = z
  .string()
  .min(10, "min10")
  .max(128)
  .regex(/[A-Za-z]/, "needLetter")
  .regex(/[0-9]/, "needNumber");

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(60),
  email: z.string().trim().toLowerCase().email().max(200),
  password: passwordSchema,
  role: z.enum(["STUDENT", "COACH"]),
  locale: z.enum(["zh-HK", "en"]).default("zh-HK"),
  acceptTerms: z.literal("on"),
});

/** Public sign-up. Admin accounts can never be created here. */
export async function registerUser(input: z.input<typeof registerSchema>) {
  const data = registerSchema.parse(input);
  const exists = await prisma.user.findUnique({ where: { email: data.email } });
  if (exists) throw new AppError("emailTaken");
  const passwordHash = await hashPassword(data.password);
  return prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email: data.email,
        name: data.name,
        passwordHash,
        role: data.role,
        locale: data.locale,
      },
    });
    if (data.role === "COACH") {
      await tx.coachProfile.create({
        data: { userId: user.id, displayName: data.name, skills: [], languages: [] },
      });
    }
    return { id: user.id, role: user.role };
  });
}

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

/**
 * Always behaves the same whether or not the email exists (no account enumeration).
 * The raw token is only sent by email; only its hash is stored.
 */
export async function requestPasswordReset(emailRaw: string, baseUrl: string) {
  const email = z.string().trim().toLowerCase().email().safeParse(emailRaw);
  if (!email.success) return;
  const user = await prisma.user.findUnique({ where: { email: email.data } });
  if (!user || user.status !== "ACTIVE") return;

  const token = randomBytes(32).toString("base64url");
  await prisma.passwordResetToken.create({
    data: {
      userId: user.id,
      tokenHash: sha256(token),
      expiresAt: new Date(Date.now() + 30 * 60_000),
    },
  });
  const link = `${baseUrl}/reset-password?token=${token}`;
  const zh = user.locale === "zh-HK";
  await sendMail({
    to: user.email,
    subject: zh ? "Connect Coach 重設密碼" : "Reset your Connect Coach password",
    text: zh
      ? `你好 ${user.name}，\n\n請於 30 分鐘內按以下連結重設密碼：\n${link}\n\n如非本人操作，請忽略此電郵。`
      : `Hi ${user.name},\n\nUse this link within 30 minutes to reset your password:\n${link}\n\nIf you didn't request this, ignore this email.`,
  });
}

export async function resetPassword(token: string, newPassword: string) {
  const password = passwordSchema.parse(newPassword);
  const record = await prisma.passwordResetToken.findUnique({
    where: { tokenHash: sha256(token) },
  });
  if (!record || record.usedAt || record.expiresAt < new Date()) throw new AppError("tokenInvalid");
  const passwordHash = await hashPassword(password);
  await prisma.$transaction(async (tx) => {
    // Conditional update makes the token strictly single-use under concurrency.
    const used = await tx.passwordResetToken.updateMany({
      where: { id: record.id, usedAt: null },
      data: { usedAt: new Date() },
    });
    if (used.count !== 1) throw new AppError("tokenInvalid");
    await tx.user.update({
      where: { id: record.userId },
      data: {
        passwordHash,
        sessionVersion: { increment: 1 },
        failedLogins: 0,
        lockedUntil: null,
      },
    });
    await audit(tx, record.userId, "user.password_reset", "User", record.userId);
  });
}

export async function changePassword(userId: string, current: string, next: string) {
  const password = passwordSchema.parse(next);
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (!(await verifyPassword(user.passwordHash, current))) throw new AppError("wrongPassword");
  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash: await hashPassword(password), sessionVersion: { increment: 1 } },
  });
}
