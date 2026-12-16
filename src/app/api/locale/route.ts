import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";

const VALID = new Set(["zh-HK", "en"]);

export async function POST(req: Request) {
  const { locale } = (await req.json().catch(() => ({}))) as { locale?: string };
  if (!locale || !VALID.has(locale)) {
    return NextResponse.json({ error: "invalidInput" }, { status: 400 });
  }

  const user = await getCurrentUser();
  if (user) {
    await prisma.user.update({ where: { id: user.id }, data: { locale } }).catch(() => {});
  }

  const allowIframe = process.env.ALLOW_IFRAME_PREVIEW === "true";
  const isHttps =
    req.headers.get("x-forwarded-proto") === "https" || req.url.startsWith("https://");

  const res = NextResponse.json({ ok: true, locale });
  res.cookies.set("cc_locale", locale, {
    httpOnly: false,
    sameSite: allowIframe ? "none" : "lax",
    secure: allowIframe || isHttps,
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  return res;
}
