import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Plus_Jakarta_Sans } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages, getTranslations } from "next-intl/server";
import { getCurrentUser } from "@/lib/session";
import { AppShellNav } from "@/components/AppShellNav";
import { PwaRegister } from "@/components/PwaRegister";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Connect Coach", template: "%s · Connect Coach" },
  description: "Verified 1-on-1 coaching marketplace in Hong Kong.",
  appleWebApp: { capable: true, title: "Connect Coach", statusBarStyle: "default" },
  icons: {
    icon: "/icons/icon-192.png",
    apple: "/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#14243b",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [locale, messages, user, tLegal] = await Promise.all([
    getLocale(),
    getMessages(),
    getCurrentUser(),
    getTranslations("legal"),
  ]);

  return (
    <html lang={locale} className={jakarta.variable}>
      <body>
        <NextIntlClientProvider locale={locale} messages={messages}>
          <PwaRegister />
          <AppShellNav user={user} locale={locale} />
          <main className="main-content">
            <div className="container">{children}</div>
          </main>
          <footer className="footer">
            <div className="container row-between">
              <span>© {new Date().getFullYear()} Connect Coach</span>
              <div className="row">
                <Link href="/legal/terms" className="muted">
                  {tLegal("termsLink")}
                </Link>
                <Link href="/legal/privacy" className="muted">
                  {tLegal("privacyLink")}
                </Link>
              </div>
            </div>
          </footer>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
