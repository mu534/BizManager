"use server";

// NOTE: Firebase session tokens are NOT invalidated here. The Firebase Admin
// SDK is not integrated in this codebase. The status change takes effect at the
// next DB-verified request; any active Firebase ID token remains valid until it
// expires (typically 1 hour). Full session revocation requires integrating
// firebase-admin and calling auth().revokeRefreshTokens(firebaseUid).

import { revalidatePath } from "next/cache";
import { requirePlatformAdmin } from "@server/services/platform-admin.service";
import { writePlatformAudit } from "@server/services/platform-admin.service";
import { prisma } from "@server/db/prisma";
import { appError } from "@shared/errors";

function validateReason(reason: string): string {
  const trimmed = reason.trim();
  if (trimmed.length < 5 || trimmed.length > 500) {
    throw appError.validationError("Enter a reason between 5 and 500 characters.");
  }
  return trimmed;
}

export async function suspendUser(userId: string, reason: string): Promise<void> {
  const admin = await requirePlatformAdmin(["SUPER_ADMIN"]);
  const trimmed = validateReason(reason);

  await prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { id: userId }, select: { status: true } });
    if (!user) throw appError.notFound("User not found.");
    if (user.status === "DELETED") throw appError.conflict("A deleted user cannot be suspended.");
    if (user.status === "SUSPENDED") return;

    await tx.user.update({ where: { id: userId }, data: { status: "SUSPENDED" } });
    await writePlatformAudit(tx, {
      actorUserId: admin.userId,
      action: "USER_SUSPENDED",
      targetType: "User",
      targetId: userId,
      metadata: { from: user.status, to: "SUSPENDED", reason: trimmed },
    });
  });

  revalidatePath(`/admin/users/${userId}`);
  revalidatePath("/admin/users");
}

export async function reactivateUser(userId: string, reason: string): Promise<void> {
  const admin = await requirePlatformAdmin(["SUPER_ADMIN"]);
  const trimmed = validateReason(reason);

  await prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { id: userId }, select: { status: true } });
    if (!user) throw appError.notFound("User not found.");
    if (user.status === "DELETED") throw appError.conflict("A deleted user cannot be reactivated.");
    if (user.status === "ACTIVE") return;

    await tx.user.update({ where: { id: userId }, data: { status: "ACTIVE" } });
    await writePlatformAudit(tx, {
      actorUserId: admin.userId,
      action: "USER_REACTIVATED",
      targetType: "User",
      targetId: userId,
      metadata: { from: user.status, to: "ACTIVE", reason: trimmed },
    });
  });

  revalidatePath(`/admin/users/${userId}`);
  revalidatePath("/admin/users");
}
