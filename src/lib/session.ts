import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import type { Role } from "@prisma/client";
import { auth } from "./auth";
import { prisma } from "./db";
import { AppError } from "./errors";

export type CurrentUser = {
  id: string;
  email: string;
  name: string;
  role: Role;
  locale: string;
  creditBalance: number;
  coachProfileId: string | null;
};

/**
 * Returns the signed-in user, re-validated against the database on every request:
 * frozen accounts and sessions issued before a password change are rejected.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = (await auth()) as { uid?: string; sv?: number } | null;
  if (!session?.uid) return null;
  const user = await prisma.user.findUnique({
    where: { id: session.uid },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      locale: true,
      status: true,
      sessionVersion: true,
      creditBalance: true,
      coachProfile: { select: { id: true } },
    },
  });
  if (!user || user.status !== "ACTIVE" || user.sessionVersion !== session.sv) return null;
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    locale: user.locale,
    creditBalance: user.creditBalance,
    coachProfileId: user.coachProfile?.id ?? null,
  };
});

/** For pages/layouts: redirect to login (or home) when not allowed. */
export async function requirePageUser(...roles: Role[]): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (roles.length && !roles.includes(user.role)) redirect("/");
  return user;
}

/** For server actions / route handlers: throw instead of redirecting. */
export async function requireUser(...roles: Role[]): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) throw new AppError("unauthorized", 401);
  if (roles.length && !roles.includes(user.role)) throw new AppError("forbidden", 403);
  return user;
}

/** Coach-only helper that also resolves the coach profile id. */
export async function requireCoach(): Promise<CurrentUser & { coachProfileId: string }> {
  const user = await requireUser("COACH");
  if (!user.coachProfileId) throw new AppError("notFound", 404);
  return user as CurrentUser & { coachProfileId: string };
}

export function homeFor(role: Role) {
  return role === "ADMIN" ? "/admin" : role === "COACH" ? "/coach" : "/bookings";
}
