import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { listMessages, sendMessage } from "@/server/services/chat";
import { rateLimit } from "@/lib/rate-limit";
import { AppError } from "@/lib/errors";

export async function GET(
  req: Request,
  context: { params: Promise<{ conversationId: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  try {
    const { conversationId } = await context.params;
    const after = new URL(req.url).searchParams.get("after") ?? undefined;
    const { messages } = await listMessages(user, conversationId, after);
    return NextResponse.json({ messages });
  } catch (e) {
    if (e instanceof AppError) {
      return NextResponse.json({ error: e.code }, { status: e.status });
    }
    return NextResponse.json({ error: "invalidInput" }, { status: 500 });
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ conversationId: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  try {
    await rateLimit(`chat:${user.id}`, 30, 60);
    const { conversationId } = await context.params;
    const json = (await req.json()) as { body?: string };
    const message = await sendMessage(user, conversationId, json.body ?? "");
    return NextResponse.json({ message }, { status: 201 });
  } catch (e) {
    if (e instanceof AppError) {
      return NextResponse.json({ error: e.code }, { status: e.status });
    }
    return NextResponse.json({ error: "invalidInput" }, { status: 400 });
  }
}
