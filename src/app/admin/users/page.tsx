import { getTranslations } from "next-intl/server";
import { prisma } from "@/lib/db";
import { requirePageUser } from "@/lib/session";
import { UserAdminControls } from "../AdminForms";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const [admin, t] = await Promise.all([requirePageUser("ADMIN"), getTranslations("admin")]);
  const users = await prisma.user.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      status: true,
      creditBalance: true,
      createdAt: true,
    },
  });

  return (
    <div className="stack">
      <h1>{t("users")}</h1>
      <div className="stack-sm">
        {users.map((u) => (
          <div key={u.id} className="card stack-sm">
            <div className="row-between">
              <div>
                <strong>{u.name}</strong> <span className="muted">({u.email})</span>
              </div>
              <div className="row">
                <span className="badge badge-neutral">{u.role}</span>
                <span className={`badge ${u.status === "ACTIVE" ? "badge-jade" : "badge-danger"}`}>
                  {u.status}
                </span>
                <span className="badge badge-amber">◈ {u.creditBalance}</span>
              </div>
            </div>
            <UserAdminControls userId={u.id} status={u.status} isSelf={u.id === admin.id} />
          </div>
        ))}
      </div>
    </div>
  );
}
