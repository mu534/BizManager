"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@components/ui/button";
import { ConfirmActionDialog } from "@components/admin/ConfirmActionDialog";
import { setBusinessStatusAction } from "./actions";
import type { BusinessStatus } from "@prisma/client";

interface BusinessStatusActionsProps {
  businessId: string;
  currentStatus: BusinessStatus;
}

export function BusinessStatusActions({ businessId, currentStatus }: BusinessStatusActionsProps) {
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
    await setBusinessStatusAction(businessId, targetStatus, reason);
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
        title={targetStatus === "SUSPENDED" ? "Suspend business?" : "Reactivate business?"}
        description={
          targetStatus === "SUSPENDED"
            ? "Members will be unable to record transactions. The business data is not removed."
            : "Members will regain full access according to their subscription."
        }
        requireReason
        reasonLabel="Reason (required)"
        onConfirm={handleConfirm}
        onCancel={() => setDialogOpen(false)}
      />
    </>
  );
}
