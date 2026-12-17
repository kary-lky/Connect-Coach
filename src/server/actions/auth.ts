"use server";

import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { signIn, signOut } from "@/lib/auth";
import { runAction, formToObject } from "@/lib/action";
import { rateLimit, clientIp } from "@/lib/rate-limit";
import { requireUser, homeFor } from "@/lib/session";
import { prisma } from "@/lib/db";
import {
  registerUser,
  requestPasswordReset,
  resetPassword,
  changePassword,
} from "@/server/services/account";
import type { ActionResult, ErrorCode } from "@/lib/errors";

const ALLOWED_LOGIN_ERRORS = new Set<ErrorCode>([
  "invalidCredentials",
  "accountLocked",
  "accountFrozen",
  "rateLimited",
]);

export async function loginAction(
  _prev: ActionResult | null,
  fd: FormData,
): Promise<ActionResult> {
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const password = String(fd.get("password") ?? "");
  try {
    await signIn("credentials", { email, password, redirect: false });
  } catch (e) {
    if (e instanceof AuthError) {
      const code = (e as { code?: string }).code as ErrorCode | undefined;
      return {
        ok: false,
        error: code && ALLOWED_LOGIN_ERRORS.has(code) ? code : "invalidCredentials",
      };
    }
    throw e;
  }

  const user = await prisma.user.findUnique({ where: { email }, select: { role: true } });
  redirect(user ? homeFor(user.role) : "/");
}

export async function registerAction(
  _prev: ActionResult | null,
  fd: FormData,
): Promise<ActionResult> {
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const password = String(fd.get("password") ?? "");

  const res = await runAction(async () => {
    await rateLimit(`register:${await clientIp()}`, 10, 3600);
    const created = await registerUser(formToObject(fd) as Parameters<typeof registerUser>[0]);
    return created.role;
  });
  if (!res.ok) return res;

  await signIn("credentials", { email, password, redirect: false });
  redirect(res.data === "COACH" ? "/coach/profile" : "/coaches");
}

export async function logoutAction() {
  await signOut({ redirectTo: "/" });
}

export async function forgotPasswordAction(
  _prev: ActionResult | null,
  fd: FormData,
): Promise<ActionResult> {
  return runAction(async () => {
    await rateLimit(`forgot:${await clientIp()}`, 5, 3600);
    const email = String(fd.get("email") ?? "");
    const baseUrl =
      process.env.AUTH_URL ||
      (process.env.RAILWAY_PUBLIC_DOMAIN
        ? `https://${process.env.RAILWAY_PUBLIC_DOMAIN}`
        : "http://localhost:3000");
    await requestPasswordReset(email, baseUrl);
  });
}

export async function resetPasswordAction(
  _prev: ActionResult | null,
  fd: FormData,
): Promise<ActionResult> {
  return runAction(async () => {
    const token = String(fd.get("token") ?? "");
    const password = String(fd.get("password") ?? "");
    await resetPassword(token, password);
  });
}

export async function changePasswordAction(
  _prev: ActionResult | null,
  fd: FormData,
): Promise<ActionResult> {
  const res = await runAction(async () => {
    const user = await requireUser();
    await changePassword(
      user.id,
      String(fd.get("currentPassword") ?? ""),
      String(fd.get("newPassword") ?? ""),
    );
  });
  if (res.ok) {
    revalidatePath("/");
    await signOut({ redirectTo: "/login?changed=1" });
  }
  return res;
}
