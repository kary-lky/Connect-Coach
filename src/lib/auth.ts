import "server-only";
import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";
import { prisma } from "./db";
import { burnPasswordCheck, verifyPassword } from "./password";
import { rateLimit } from "./rate-limit";
import { AppError } from "./errors";

const MAX_FAILED = 5;
const LOCK_MINUTES = 15;

class LoginError extends CredentialsSignin {
  constructor(code: string) {
    super();
    this.code = code;
  }
}

const credsSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(200),
  password: z.string().min(1).max(200),
});

const allowIframePreview = process.env.ALLOW_IFRAME_PREVIEW === "true";

export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 7 },
  pages: { signIn: "/login" },
  trustHost: true,
  ...(allowIframePreview
    ? {
        cookies: {
          sessionToken: {
            options: { httpOnly: true, sameSite: "none" as const, path: "/", secure: true },
          },
          callbackUrl: {
            options: { sameSite: "none" as const, path: "/", secure: true },
          },
          csrfToken: {
            options: { httpOnly: true, sameSite: "none" as const, path: "/", secure: true },
          },
        },
      }
    : {}),
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(raw, request) {
        const parsed = credsSchema.safeParse(raw);
        if (!parsed.success) throw new LoginError("invalidCredentials");
        const { email, password } = parsed.data;

        const ip =
          request?.headers?.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
        try {
          await rateLimit(`login:ip:${ip}`, 30, 15 * 60);
          await rateLimit(`login:email:${email}`, 10, 15 * 60);
        } catch (e) {
          if (e instanceof AppError) throw new LoginError("rateLimited");
          throw e;
        }

        const user = await prisma.user.findUnique({ where: { email } });
        if (!user) {
          await burnPasswordCheck(password);
          throw new LoginError("invalidCredentials");
        }
        if (user.lockedUntil && user.lockedUntil > new Date()) {
          throw new LoginError("accountLocked");
        }
        const ok = await verifyPassword(user.passwordHash, password);
        if (!ok) {
          const failed = user.failedLogins + 1;
          await prisma.user.update({
            where: { id: user.id },
            data:
              failed >= MAX_FAILED
                ? { failedLogins: 0, lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60_000) }
                : { failedLogins: failed },
          });
          throw new LoginError("invalidCredentials");
        }
        if (user.status !== "ACTIVE") throw new LoginError("accountFrozen");

        if (user.failedLogins > 0 || user.lockedUntil) {
          await prisma.user.update({
            where: { id: user.id },
            data: { failedLogins: 0, lockedUntil: null },
          });
        }
        return { id: user.id, role: user.role, sv: user.sessionVersion };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.uid = user.id as string;
        token.role = (user as { role: string }).role;
        token.sv = (user as { sv: number }).sv;
      }
      return token;
    },
    session({ session, token }) {
      // Only expose the minimum. Authorization always re-checks the DB (see session.ts).
      (session as unknown as { uid: string; sv: number }).uid = token.uid as string;
      (session as unknown as { uid: string; sv: number }).sv = token.sv as number;
      return session;
    },
  },
});
