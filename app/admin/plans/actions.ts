"use server";

import { adminPageGuard } from "@server/auth/require-admin-page";
import { updatePlanCommercials, type UpdatePlanInput } from "@server/services/platform-admin.service";
import type { FormState } from "@shared/form-state";

/** Called by PlanEditor (client-side direct call, non-useActionState). */
export async function updatePlanDirectAction(input: UpdatePlanInput): Promise<void> {
  const admin = await adminPageGuard(["SUPER_ADMIN"]);
  await updatePlanCommercials(admin, input);
}

/** Called by PlanForm (useActionState-compatible). Reads from formData. */
export async function updatePlanAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    const planId = String(formData.get("planId") ?? "");
    const priceStr = String(formData.get("price") ?? "0");
    const discountStr = String(formData.get("discount") ?? "0");
    const isActive = formData.has("isActive");

    const monthlyPriceMinor = Math.round(parseFloat(priceStr) * 100);
    const annualDiscountBps = Math.round(parseFloat(discountStr) * 100);

    if (!Number.isFinite(monthlyPriceMinor) || monthlyPriceMinor < 0) {
      return { ok: false, message: "Invalid price.", values: { price: priceStr, discount: discountStr } };
    }
    if (!Number.isFinite(annualDiscountBps) || annualDiscountBps < 0 || annualDiscountBps > 10000) {
      return { ok: false, message: "Discount must be 0–100%.", values: { price: priceStr, discount: discountStr } };
    }

    const admin = await adminPageGuard(["SUPER_ADMIN"]);
    await updatePlanCommercials(admin, { planId, monthlyPriceMinor, annualDiscountBps, isActive });
    return { ok: true, message: "Plan updated." };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : "Failed to update plan." };
  }
}
