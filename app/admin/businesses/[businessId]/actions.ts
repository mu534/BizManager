"use server";

import { adminPageGuard } from "@server/auth/require-admin-page";
import { setBusinessStatus } from "@server/services/platform-admin.service";

export async function setBusinessStatusAction(
  businessId: string,
  status: "ACTIVE" | "SUSPENDED",
  reason: string,
): Promise<void> {
  const admin = await adminPageGuard(["SUPER_ADMIN"]);
  await setBusinessStatus(admin, businessId, status, reason);
}
