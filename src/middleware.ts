import { NextResponse, type NextRequest } from "next/server";

export function middleware(req: NextRequest) {
  const res = NextResponse.next();

  const isDev = process.env.NODE_ENV !== "production";
  const isHttps =
    req.headers.get("x-forwarded-proto") === "https" ||
    process.env.FORCE_HTTPS === "true";
  const allowIframePreview = process.env.ALLOW_IFRAME_PREVIEW === "true";

  // Keep /api/files/* sandbox CSP intact (set by the file route itself).
  if (!req.nextUrl.pathname.startsWith("/api/files/")) {
    const csp = [
      "default-src 'self'",
      `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:",
      "font-src 'self'",
      `connect-src 'self'${isDev ? " ws:" : ""}`,
      "worker-src 'self'",
      "manifest-src 'self'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      ...(allowIframePreview ? [] : ["frame-ancestors 'none'"]),
      ...(isHttps ? ["upgrade-insecure-requests"] : []),
    ].join("; ");

    res.headers.set("Content-Security-Policy", csp);
  }

  res.headers.set("X-Content-Type-Options", "nosniff");
  if (!allowIframePreview) {
    res.headers.set("X-Frame-Options", "DENY");
  }
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  res.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");

  if (isHttps) {
    res.headers.set(
      "Strict-Transport-Security",
      "max-age=63072000; includeSubDomains; preload",
    );
  }

  return res;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icons|apple-touch-icon.png|sw.js).*)",
  ],
};
