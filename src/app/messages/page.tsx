import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { requirePageUser } from "@/lib/session";
import { listConversations } from "@/server/services/chat";
import { formatDateTime } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function MessagesPage() {
  const [user, locale, t] = await Promise.all([
    requirePageUser("STUDENT", "COACH"),
    getLocale(),
    getTranslations("messages"),
  ]);
  const conversations = await listConversations(user);

  return (
    <div className="stack">
      <h1>{t("title")}</h1>
      {conversations.length === 0 ? (
        <div className="card muted" style={{ textAlign: "center", padding: 36 }}>
          {t("empty")}
        </div>
      ) : (
        <div className="stack-sm">
          {conversations.map((c) => {
            const peer = user.role === "COACH" ? c.student.name : c.coach.displayName;
            const last = c.messages[0];
            return (
              <Link key={c.id} href={`/messages/${c.id}`} className="card card-hover row-between">
                <div className="row" style={{ flexWrap: "nowrap" }}>
                  <div className="avatar">{peer.slice(0, 2).toUpperCase()}</div>
                  <div>
                    <strong>{peer}</strong>
                    <div className="muted">
                      {last ? last.body.slice(0, 80) : "—"}
                    </div>
                  </div>
                </div>
                <span className="muted">{formatDateTime(c.lastMessageAt, locale)}</span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
