"use client";

import { useState } from "react";
import { Button } from "@components/ui/button";
import { ConfirmActionDialog } from "@components/admin/ConfirmActionDialog";
import { suspendUser, reactivateUser } from "./actions";

interface UserStatusActionsProps {
  userId: string;
  currentStatus: "ACTIVE" | "SUSPENDED" | "DELETED";
}

export function UserStatusActions({ userId, currentStatus }: UserStatusActionsProps) {
  const [dialog, setDialog] = useState<"suspend" | "reactivate" | null>(null);

  if (currentStatus === "DELETED") return null;

  async function handleConfirm(reason: string) {
    if (dialog === "suspend") {
      await suspendUser(userId, reason);
    } else if (dialog === "reactivate") {
      await reactivateUser(userId, reason);
    }
    setDialog(null);
  }

  return (
    <>
      <div className="flex gap-2">
        {currentStatus === "ACTIVE" && (
          <Button variant="danger" onClick={() => setDialog("suspend")}>
            Suspend user
          </Button>
        )}
        {currentStatus === "SUSPENDED" && (
          <Button variant="primary" onClick={() => setDialog("reactivate")}>
            Reactivate user
          </Button>
        )}
      </div>

      <ConfirmActionDialog
        open={dialog === "suspend"}
        title="Suspend user"
        description="The user will not be able to sign in. This takes effect at their next DB-verified request."
        requireReason
        reasonLabel="Reason for suspension"
        onConfirm={handleConfirm}
        onCancel={() => setDialog(null)}
      />
      <ConfirmActionDialog
        open={dialog === "reactivate"}
        title="Reactivate user"
        description="The user's access will be restored."
        requireReason
        reasonLabel="Reason for reactivation"
        onConfirm={handleConfirm}
        onCancel={() => setDialog(null)}
      />
    </>
  );
}
