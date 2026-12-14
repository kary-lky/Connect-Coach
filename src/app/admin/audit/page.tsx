import { getLocale, getTranslations } from "next-intl/server";
import { prisma } from "@/lib/db";
import { requirePageUser } from "@/lib/session";
import { formatDateTime } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function AdminAuditPage() {
  await requirePageUser("ADMIN");
  const [locale, t] = await Promise.all([getLocale(), getTranslations("admin")]);

  const logs = await prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { actor: { select: { email: true } } },
  });

  return (
    <div className="stack">
      <h1>{t("audit")}</h1>
      <div className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>Time</th>
              <th>Actor</th>
              <th>Action</th>
              <th>Target</th>
              <th>Details</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((l) => (
              <tr key={l.id}>
                <td>{formatDateTime(l.createdAt, locale)}</td>
                <td>{l.actor?.email ?? "system"}</td>
                <td>
                  <code>{l.action}</code>
                </td>
                <td>
                  {l.targetType}:{l.targetId.slice(0, 10)}
                </td>
                <td className="muted">{l.meta ? JSON.stringify(l.meta) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
