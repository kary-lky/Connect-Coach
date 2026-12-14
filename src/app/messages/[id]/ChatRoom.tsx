"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";

type Msg = {
  id: string;
  senderId: string;
  body: string;
  createdAt: string;
  sender: { name: string };
};

export function ChatRoom({
  conversationId,
  meId,
  initialMessages,
}: {
  conversationId: string;
  meId: string;
  initialMessages: Msg[];
}) {
  const t = useTranslations("messages");
  const [messages, setMessages] = useState<Msg[]>(initialMessages);
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const lastAt = useRef<string>(initialMessages.at(-1)?.createdAt ?? "");

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  useEffect(() => {
    const timer = setInterval(async () => {
      try {
        const q = lastAt.current ? `?after=${encodeURIComponent(lastAt.current)}` : "";
        const res = await fetch(`/api/chat/${conversationId}/messages${q}`, { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { messages: Msg[] };
        if (data.messages.length > 0) {
          setMessages((prev) => {
            const seen = new Set(prev.map((m) => m.id));
            const next = [...prev, ...data.messages.filter((m) => !seen.has(m.id))];
            lastAt.current = next.at(-1)?.createdAt ?? lastAt.current;
            return next;
          });
        }
      } catch {
        // transient network error; retry on next poll
      }
    }, 3500);
    return () => clearInterval(timer);
  }, [conversationId]);

  async function onSend(e: React.FormEvent) {
    e.preventDefault();
    const text = body.trim();
    if (!text || sending) return;
    setSending(true);
    try {
      const res = await fetch(`/api/chat/${conversationId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: text }),
      });
      if (res.ok) {
        const { message } = (await res.json()) as { message: Msg };
        setBody("");
        setMessages((prev) => {
          const next = [...prev, message];
          lastAt.current = message.createdAt;
          return next;
        });
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="chat-shell">
      <div className="chat-messages">
        {messages.map((m) => {
          const mine = m.senderId === meId;
          return (
            <div key={m.id} className={`bubble ${mine ? "bubble-me" : "bubble-other"}`}>
              <div>{m.body}</div>
              <div className="bubble-time">
                {new Date(m.createdAt).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                  hour12: false,
                })}
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      <form onSubmit={onSend} className="chat-form">
        <input
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder={t("placeholder")}
          maxLength={2000}
          className="input"
        />
        <button type="submit" disabled={sending || !body.trim()} className="btn btn-primary">
          {t("send")}
        </button>
      </form>
    </div>
  );
}
