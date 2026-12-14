import "server-only";
import type { Prisma } from "@prisma/client";
import type { Tx } from "./db";

export async function audit(
  tx: Tx,
  actorId: string | null,
  action: string,
  targetType: string,
  targetId: string,
  meta?: Prisma.InputJsonValue,
) {
  await tx.auditLog.create({
    data: { actorId, action, targetType, targetId, meta },
  });
}
