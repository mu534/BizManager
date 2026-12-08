"use server";

import { revalidatePath } from "next/cache";
import {
  requirePlatformAdmin,
  setBusinessStatus,
} from "@server/services/platform-admin.service";

export async function suspendBusiness(businessId: string, reason: string): Promise<void> {
  const admin = await requirePlatformAdmin(["SUPER_ADMIN"]);
  await setBusinessStatus(admin, businessId, "SUSPENDED", reason);
  revalidatePath(`/admin/businesses/${businessId}`);
  revalidatePath("/admin/businesses");
}

export async function reactivateBusiness(businessId: string, reason: string): Promise<void> {
  const admin = await requirePlatformAdmin(["SUPER_ADMIN"]);
  await setBusinessStatus(admin, businessId, "ACTIVE", reason);
  revalidatePath(`/admin/businesses/${businessId}`);
  revalidatePath("/admin/businesses");
}
