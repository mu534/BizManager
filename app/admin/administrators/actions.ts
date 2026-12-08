"use server";

import { adminPageGuard } from "@server/auth/require-admin-page";
import { prisma } from "@server/db/prisma";
import { appError } from "@shared/errors";
import { writePlatformAudit } from "@server/services/platform-admin.service";
import type { PlatformAdminRole } from "@prisma/client";
import type { FormState } from "@shared/form-state";

const VALID_ROLES: PlatformAdminRole[] = ["SUPER_ADMIN", "FINANCE", "SUPPORT"];

function isValidRole(v: string): v is PlatformAdminRole {
  return (VALID_ROLES as string[]).includes(v);
}

export async function grantAdminAccessAction(formData: FormData): Promise<FormState> {
  const admin = await adminPageGuard(["SUPER_ADMIN"]);

  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const roleRaw = String(formData.get("role") ?? "").trim();

  if (!email) return { ok: false, message: "Email is required." };
  if (!isValidRole(roleRaw)) {
    return { ok: false, message: "Role must be one of SUPER_ADMIN, FINANCE, or SUPPORT." };
  }
  const role = roleRaw as PlatformAdminRole;

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return { ok: false, message: "No user found with that email." };

  const existing = await prisma.platformAdmin.findUnique({ where: { userId: user.id } });

  let grantId: string;

  if (existing) {
    if (existing.revokedAt === null) {
      return { ok: false, message: "This user already has an active admin grant." };
    }
    // Revoked — reinstate
    const updated = await prisma.platformAdmin.update({
      where: { userId: user.id },
      data: { role, revokedAt: null },
    });
    grantId = updated.id;
  } else {
    const created = await prisma.platformAdmin.create({
      data: { userId: user.id, role },
    });
    grantId = created.id;
  }

  await writePlatformAudit(prisma, {
    actorUserId: admin.userId,
    action: "ADMIN_GRANTED",
    targetType: "PlatformAdmin",
    targetId: grantId,
    metadata: { email, role },
  });

  return { ok: true, message: "Access granted." };
}

export async function changeRoleAction(grantId: string, newRole: PlatformAdminRole): Promise<FormState> {
  const admin = await adminPageGuard(["SUPER_ADMIN"]);

  if (!isValidRole(newRole)) {
    return { ok: false, message: "Invalid role." };
  }

  const grant = await prisma.platformAdmin.findUnique({ where: { id: grantId } });
  if (!grant || grant.revokedAt !== null) {
    return { ok: false, message: "Grant not found or already revoked." };
  }

  if (grant.userId === admin.userId) {
    return { ok: false, message: "You cannot change your own role." };
  }

  const oldRole = grant.role;
  await prisma.platformAdmin.update({ where: { id: grantId }, data: { role: newRole } });

  await writePlatformAudit(prisma, {
    actorUserId: admin.userId,
    action: "ADMIN_ROLE_CHANGED",
    targetType: "PlatformAdmin",
    targetId: grantId,
    metadata: { from: oldRole, to: newRole },
  });

  return { ok: true, message: "Role updated." };
}

export async function revokeAdminAction(grantId: string): Promise<FormState> {
  const admin = await adminPageGuard(["SUPER_ADMIN"]);

  const grant = await prisma.platformAdmin.findUnique({ where: { id: grantId } });
  if (!grant || grant.revokedAt !== null) {
    return { ok: false, message: "Grant not found or already revoked." };
  }

  if (grant.userId === admin.userId) {
    return { ok: false, message: "You cannot revoke your own access." };
  }

  if (grant.role === "SUPER_ADMIN") {
    const activeSuperAdmins = await prisma.platformAdmin.count({
      where: { role: "SUPER_ADMIN", revokedAt: null },
    });
    if (activeSuperAdmins <= 1) {
      return { ok: false, message: "Cannot revoke the last active super administrator." };
    }
  }

  await prisma.platformAdmin.update({
    where: { id: grantId },
    data: { revokedAt: new Date() },
  });

  await writePlatformAudit(prisma, {
    actorUserId: admin.userId,
    action: "ADMIN_REVOKED",
    targetType: "PlatformAdmin",
    targetId: grantId,
    metadata: { userId: grant.userId },
  });

  return { ok: true, message: "Access revoked." };
}

export async function grantAdminAccessFormAction(_prev: FormState, formData: FormData): Promise<FormState> {
  return grantAdminAccessAction(formData);
}
