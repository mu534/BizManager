"use server";

import { adminPageGuard } from "@server/auth/require-admin-page";
import {
  approvePayment,
  rejectPayment,
} from "@server/services/subscription-payment.service";
import type { FormState } from "@shared/form-state";

export async function approvePaymentAction(paymentId: string): Promise<void> {
  const admin = await adminPageGuard(["SUPER_ADMIN", "FINANCE"]);
  await approvePayment(admin, paymentId);
}

export async function rejectPaymentAction(paymentId: string, reason: string): Promise<void> {
  const admin = await adminPageGuard(["SUPER_ADMIN", "FINANCE"]);
  await rejectPayment(admin, paymentId, reason);
}

// Legacy exports used by review-controls.tsx (useActionState-compatible)
export async function approveAction(
  paymentId: string,
  _prev: FormState,
): Promise<FormState> {
  try {
    const admin = await adminPageGuard(["SUPER_ADMIN", "FINANCE"]);
    await approvePayment(admin, paymentId);
    return { ok: true, message: "Payment approved and subscription period granted." };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : "Failed to approve payment." };
  }
}

export async function rejectAction(
  paymentId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    const reason = String(formData.get("reason") ?? "").trim();
    const admin = await adminPageGuard(["SUPER_ADMIN", "FINANCE"]);
    await rejectPayment(admin, paymentId, reason);
    return { ok: true, message: "Payment rejected." };
  } catch (err) {
    const values = { reason: String(formData.get("reason") ?? "") };
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Failed to reject payment.",
      values,
      nonce: Date.now(),
    };
  }
}
