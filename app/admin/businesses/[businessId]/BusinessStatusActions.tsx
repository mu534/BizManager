"use client";

import { useState } from "react";
import { Button } from "@components/ui/button";
import { ConfirmActionDialog } from "@components/admin/ConfirmActionDialog";
import { suspendBusiness, reactivateBusiness } from "./actions";

interface BusinessStatusActionsProps {
  businessId: string;
  currentStatus: "ACTIVE" | "SUSPENDED" | "DELETED";
}

export function BusinessStatusActions({
  businessId,
  currentStatus,
}: BusinessStatusActionsProps) {
  const [dialog, setDialog] = useState<"suspend" | "reactivate" | null>(null);

  if (currentStatus === "DELETED") return null;

  async function handleConfirm(reason: string) {
    if (dialog === "suspend") {
      await suspendBusiness(businessId, reason);
    } else if (dialog === "reactivate") {
      await reactivateBusiness(businessId, reason);
    }
    setDialog(null);
  }

  return (
    <>
      <div className="flex gap-2">
        {currentStatus === "ACTIVE" && (
          <Button variant="danger" onClick={() => setDialog("suspend")}>
            Suspend business
          </Button>
        )}
        {currentStatus === "SUSPENDED" && (
          <Button variant="primary" onClick={() => setDialog("reactivate")}>
            Reactivate business
          </Button>
        )}
      </div>

      <ConfirmActionDialog
        open={dialog === "suspend"}
        title="Suspend business"
        description="The business and its members will lose access. This cannot be undone without a reactivation."
        requireReason
        reasonLabel="Reason for suspension"
        onConfirm={handleConfirm}
        onCancel={() => setDialog(null)}
      />
      <ConfirmActionDialog
        open={dialog === "reactivate"}
        title="Reactivate business"
        description="The business will regain access subject to its subscription status."
        requireReason
        reasonLabel="Reason for reactivation"
        onConfirm={handleConfirm}
        onCancel={() => setDialog(null)}
      />
    </>
  );
}
