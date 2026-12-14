import "server-only";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import type { CurrentUser } from "@/lib/session";

export async function startOrGetConversation(studentId: string, coachId: string) {
  const coach = await prisma.coachProfile.findUnique({ where: { id: coachId } });
  if (!coach || coach.status !== "APPROVED") throw new AppError("notFound", 404);
  if (coach.userId === studentId) throw new AppError("cannotBookSelf");

  return prisma.conversation.upsert({
    where: { studentId_coachId: { studentId, coachId } },
    update: {},
    create: { studentId, coachId },
  });
}

export async function assertConversationMember(user: CurrentUser, conversationId: string) {
  const conv = await prisma.conversation.findUnique({
    where: { id: conversationId },
    include: {
      student: { select: { id: true, name: true } },
      coach: { select: { id: true, userId: true, displayName: true } },
    },
  });
  if (!conv) throw new AppError("notFound", 404);
  const isParticipant = conv.studentId === user.id || conv.coach.userId === user.id;
  if (!isParticipant) throw new AppError("forbidden", 403);
  return conv;
}

export async function sendMessage(user: CurrentUser, conversationId: string, bodyRaw: string) {
  const body = z.string().trim().min(1).max(2000).parse(bodyRaw);
  await assertConversationMember(user, conversationId);

  return prisma.$transaction(async (tx) => {
    const msg = await tx.message.create({
      data: { conversationId, senderId: user.id, body },
      select: {
        id: true,
        senderId: true,
        body: true,
        createdAt: true,
        sender: { select: { name: true } },
      },
    });
    await tx.conversation.update({
      where: { id: conversationId },
      data: { lastMessageAt: msg.createdAt },
    });
    return msg;
  });
}

export async function listConversations(user: CurrentUser) {
  const where =
    user.role === "COACH" && user.coachProfileId
      ? { coachId: user.coachProfileId }
      : { studentId: user.id };

  return prisma.conversation.findMany({
    where,
    orderBy: { lastMessageAt: "desc" },
    include: {
      student: { select: { id: true, name: true } },
      coach: { select: { id: true, displayName: true, headline: true } },
      messages: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { id: true, body: true, senderId: true, createdAt: true, readAt: true },
      },
    },
  });
}

export async function listMessages(user: CurrentUser, conversationId: string, afterIso?: string) {
  const conv = await assertConversationMember(user, conversationId);
  const afterDate = afterIso ? new Date(afterIso) : null;
  const validAfter = afterDate && !Number.isNaN(afterDate.getTime()) ? afterDate : null;

  const messages = await prisma.message.findMany({
    where: {
      conversationId,
      ...(validAfter ? { createdAt: { gt: validAfter } } : {}),
    },
    orderBy: { createdAt: "asc" },
    take: 200,
    select: {
      id: true,
      senderId: true,
      body: true,
      createdAt: true,
      readAt: true,
      sender: { select: { name: true } },
    },
  });

  // Mark incoming messages as read.
  await prisma.message.updateMany({
    where: { conversationId, senderId: { not: user.id }, readAt: null },
    data: { readAt: new Date() },
  });

  return { conv, messages };
}
