"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import type { CurrentUser } from "@/lib/session";
import { logoutAction } from "@/server/actions/auth";
import { LocaleToggle } from "./LocaleToggle";

type NavItem = { href: string; label: string; icon: string };

export function AppShellNav({
  user,
  locale,
}: {
  user: CurrentUser | null;
  locale: string;
}) {
  const pathname = usePathname();
  const t = useTranslations("nav");
  const brand = useTranslations()("brand");

  const items: NavItem[] = !user
    ? [{ href: "/coaches", label: t("coaches"), icon: "◎" }]
    : user.role === "ADMIN"
      ? [
          { href: "/admin", label: t("admin"), icon: "◆" },
          { href: "/coaches", label: t("coaches"), icon: "◎" },
          { href: "/account", label: t("account"), icon: "⚙" },
        ]
      : user.role === "COACH"
        ? [
            { href: "/coach", label: t("coachHome"), icon: "◆" },
            { href: "/coach/slots", label: t("slots"), icon: "◷" },
            { href: "/coach/bookings", label: t("bookings"), icon: "✓" },
            { href: "/coach/earnings", label: t("earnings"), icon: "$" },
            { href: "/messages", label: t("messages"), icon: "✉" },
          ]
        : [
            { href: "/coaches", label: t("coaches"), icon: "◎" },
            { href: "/bookings", label: t("bookings"), icon: "✓" },
            { href: "/credits", label: t("credits"), icon: "◈" },
            { href: "/messages", label: t("messages"), icon: "✉" },
          ];

  const isActive = (href: string) =>
    href === "/" || href === "/coach" || href === "/admin"
      ? pathname === href
      : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <>
      <header className="topbar">
        <div className="container topbar-inner">
          <Link href="/" className="brand">
            <span className="brand-mark">
              <img src="/icons/icon-192.png" alt="Connect Coach" width={32} height={32} />
            </span>
            <span>{brand}</span>
          </Link>

          <nav className="desktop-nav" aria-label="Main navigation">
            {items.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`nav-link${isActive(item.href) ? " active" : ""}`}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="topbar-actions">
            <LocaleToggle locale={locale} />
            {user ? (
              <>
                {user.role === "STUDENT" && (
                  <Link href="/credits" className="credit-pill">
                    <span>◈</span>
                    <span>{user.creditBalance}</span>
                  </Link>
                )}
                <Link href="/account" className="btn btn-ghost btn-sm" title={user.email}>
                  {user.name.split(" ")[0]}
                </Link>
                <form action={logoutAction}>
                  <button type="submit" className="btn btn-outline btn-sm">
                    {t("logout")}
                  </button>
                </form>
              </>
            ) : (
              <>
                <Link href="/login" className="btn btn-ghost btn-sm">
                  {t("login")}
                </Link>
                <Link href="/register" className="btn btn-primary btn-sm">
                  {t("register")}
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <nav className="bottom-nav" aria-label="Mobile navigation">
        {items.slice(0, 5).map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={`bottom-nav-item${isActive(item.href) ? " active" : ""}`}
          >
            <span aria-hidden="true" style={{ fontSize: "1.1rem", lineHeight: 1 }}>
              {item.icon}
            </span>
            <span>{item.label}</span>
          </Link>
        ))}
        {!user && (
          <Link
            href="/login"
            className={`bottom-nav-item${isActive("/login") ? " active" : ""}`}
          >
            <span aria-hidden="true" style={{ fontSize: "1.1rem", lineHeight: 1 }}>
              →
            </span>
            <span>{t("login")}</span>
          </Link>
        )}
      </nav>
    </>
  );
}
