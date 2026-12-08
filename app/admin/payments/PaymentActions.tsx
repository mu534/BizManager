"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@components/ui/button";
import { ConfirmActionDialog } from "@components/admin/ConfirmActionDialog";
import { approvePaymentAction, rejectPaymentAction } from "./actions";

export function PaymentActions({ paymentId }: { paymentId: string }) {
  const router = useRouter();
  const [approveOpen, setApproveOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);

  async function handleApprove(_reason: string) {
    await approvePaymentAction(paymentId);
    setApproveOpen(false);
    router.refresh();
  }

  async function handleReject(reason: string) {
    await rejectPaymentAction(paymentId, reason);
    setRejectOpen(false);
    router.refresh();
  }

  return (
    <div className="flex items-center gap-2">
      <Button size="sm" onClick={() => setApproveOpen(true)}>
        Approve
      </Button>
      <Button variant="danger" size="sm" onClick={() => setRejectOpen(true)}>
        Reject
      </Button>

      <ConfirmActionDialog
        open={approveOpen}
        title="Approve payment?"
        description="This will grant the subscription period to the business. The action is audited and cannot be undone."
        requireReason={false}
        onConfirm={handleApprove}
        onCancel={() => setApproveOpen(false)}
      />

      <ConfirmActionDialog
        open={rejectOpen}
        title="Reject payment?"
        description="The business will see your reason and may resubmit."
        requireReason
        reasonLabel="Rejection reason (shown to business)"
        onConfirm={handleReject}
        onCancel={() => setRejectOpen(false)}
      />
    </div>
  );
}
