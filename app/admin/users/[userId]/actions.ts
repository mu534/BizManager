"use server";

import { adminPageGuard } from "@server/auth/require-admin-page";
import { prisma } from "@server/db/prisma";
import { appError } from "@shared/errors";
import { writePlatformAudit } from "@server/services/platform-admin.service";
import type { UserStatus } from "@prisma/client";

export async function setUserStatusAction(
  userId: string,
  status: "ACTIVE" | "SUSPENDED",
  reason: string,
): Promise<void> {
  const admin = await adminPageGuard(["SUPER_ADMIN"]);

  const trimmed = reason.trim();
  if (trimmed.length < 5 || trimmed.length > 500) {
    throw appError.validationError("Enter a reason between 5 and 500 characters.");
  }

  await prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { id: userId }, select: { status: true } });
    if (!user) throw appError.notFound("User not found.");
    if (user.status === "DELETED") throw appError.conflict("A deleted user cannot be changed.");
    if (user.status === (status as UserStatus)) return;

    await tx.user.update({ where: { id: userId }, data: { status } });

    await writePlatformAudit(tx, {
      actorUserId: admin.userId,
      action: status === "SUSPENDED" ? "USER_SUSPENDED" : "USER_REACTIVATED",
      targetType: "User",
      targetId: userId,
      metadata: { from: user.status, to: status, reason: trimmed },
    });
  });
}
