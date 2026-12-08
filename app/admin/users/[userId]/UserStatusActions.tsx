"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@components/ui/button";
import { ConfirmActionDialog } from "@components/admin/ConfirmActionDialog";
import { setUserStatusAction } from "./actions";
import type { UserStatus } from "@prisma/client";

interface UserStatusActionsProps {
  userId: string;
  currentStatus: UserStatus;
  adminUserId: string;
}

export function UserStatusActions({ userId, currentStatus, adminUserId: _adminUserId }: UserStatusActionsProps) {
  const router = useRouter();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [targetStatus, setTargetStatus] = useState<"ACTIVE" | "SUSPENDED">("SUSPENDED");

  function openSuspend() {
    setTargetStatus("SUSPENDED");
    setDialogOpen(true);
  }

  function openReactivate() {
    setTargetStatus("ACTIVE");
    setDialogOpen(true);
  }

  async function handleConfirm(reason: string) {
    await setUserStatusAction(userId, targetStatus, reason);
    setDialogOpen(false);
    router.refresh();
  }

  if (currentStatus === "DELETED") return null;

  return (
    <>
      {currentStatus === "ACTIVE" ? (
        <Button variant="danger" size="sm" onClick={openSuspend}>
          Suspend
        </Button>
      ) : currentStatus === "SUSPENDED" ? (
        <Button variant="secondary" size="sm" onClick={openReactivate}>
          Reactivate
        </Button>
      ) : null}

      <ConfirmActionDialog
        open={dialogOpen}
        title={targetStatus === "SUSPENDED" ? "Suspend user?" : "Reactivate user?"}
        description={
          targetStatus === "SUSPENDED"
            ? "The user will be unable to sign in. Their business data is not removed."
            : "The user will regain access to sign in and their business memberships."
        }
        requireReason
        reasonLabel="Reason (required)"
        onConfirm={handleConfirm}
        onCancel={() => setDialogOpen(false)}
      />
    </>
  );
}
