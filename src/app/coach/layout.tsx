import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { requirePageUser } from "@/lib/session";

export default async function CoachLayout({ children }: { children: React.ReactNode }) {
  await requirePageUser("COACH");
  const t = await getTranslations("nav");
  const links = [
    { href: "/coach", label: t("coachHome") },
    { href: "/coach/profile", label: t("profile") },
    { href: "/coach/slots", label: t("slots") },
    { href: "/coach/bookings", label: t("bookings") },
    { href: "/coach/earnings", label: t("earnings") },
  ];
  return (
    <div className="stack">
      <div className="subnav">
        {links.map((l) => (
          <Link key={l.href} href={l.href} className="btn btn-outline btn-sm">
            {l.label}
          </Link>
        ))}
      </div>
      {children}
    </div>
  );
}
