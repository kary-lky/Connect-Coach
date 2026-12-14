import { getTranslations } from "next-intl/server";
import { prisma } from "@/lib/db";
import { requirePageUser } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { formatHkd } from "@/lib/format";
import { togglePackageAction } from "@/server/actions/admin";
import { SettingsForm, CreatePackageForm } from "../AdminForms";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  await requirePageUser("ADMIN");
  const [t, settings, packages] = await Promise.all([
    getTranslations("admin"),
    getSettings(),
    prisma.creditPackage.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);

  return (
    <div className="stack" style={{ gap: 22 }}>
      <h1>{t("settings")}</h1>

      <div className="card">
        <SettingsForm settings={settings} />
      </div>

      <div className="card stack">
        <h2>{t("packagesTitle")}</h2>
        <div className="stack-sm">
          {packages.map((p) => (
            <div key={p.id} className="row-between" style={{ padding: "8px 0", borderBottom: "1px solid var(--border)" }}>
              <div>
                <strong>
                  {p.nameZh} / {p.nameEn}
                </strong>{" "}
                · {p.credits} credits · {formatHkd(p.priceHkd)}
              </div>
              <form action={togglePackageAction}>
                <input type="hidden" name="packageId" value={p.id} />
                <input type="hidden" name="active" value={String(!p.active)} />
                <button type="submit" className="btn btn-outline btn-sm">
                  {p.active ? t("disable") : t("enable")}
                </button>
              </form>
            </div>
          ))}
        </div>
        <CreatePackageForm />
      </div>
    </div>
  );
}
