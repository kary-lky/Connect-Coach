import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requirePageUser } from "@/lib/session";
import { listMessages } from "@/server/services/chat";
import { AppError } from "@/lib/errors";
import { ChatRoom } from "./ChatRoom";

export const dynamic = "force-dynamic";

export default async function ConversationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id }, user, t] = await Promise.all([
    params,
    requirePageUser("STUDENT", "COACH"),
    getTranslations("messages"),
  ]);

  let data;
  try {
    data = await listMessages(user, id);
  } catch (e) {
    if (e instanceof AppError) notFound();
    throw e;
  }

  const peer = user.role === "COACH" ? data.conv.student.name : data.conv.coach.displayName;
  const serialized = data.messages.map((m) => ({
    ...m,
    createdAt: m.createdAt.toISOString(),
  }));

  return (
    <div className="stack">
      <div className="row-between">
        <div>
          <Link href="/messages" className="muted">
            ← {t("back")}
          </Link>
          <h1 style={{ fontSize: "1.5rem", marginTop: 4 }}>{peer}</h1>
        </div>
      </div>
      <ChatRoom conversationId={id} meId={user.id} initialMessages={serialized} />
    </div>
  );
}
