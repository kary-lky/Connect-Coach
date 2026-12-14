import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { requirePageUser } from "@/lib/session";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requirePageUser("ADMIN");
  const t = await getTranslations("admin");
  const links = [
    { href: "/admin", label: t("overview") },
    { href: "/admin/coaches", label: t("coaches") },
    { href: "/admin/purchases", label: t("purchases") },
    { href: "/admin/payouts", label: t("payouts") },
    { href: "/admin/users", label: t("users") },
    { href: "/admin/settings", label: t("settings") },
    { href: "/admin/audit", label: t("audit") },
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
