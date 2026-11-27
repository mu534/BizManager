"use client";

import { useState } from "react";
import { Dialog } from "@components/ui/dialog";
import { Button } from "@components/ui/button";
import { Field, Textarea } from "@components/ui/field";

interface ConfirmActionDialogProps {
  open: boolean;
  title: string;
  description: string;
  requireReason?: boolean;
  reasonLabel?: string;
  onConfirm: (reason: string) => Promise<void>;
  onCancel: () => void;
  loading?: boolean;
}

export function ConfirmActionDialog({
  open,
  title,
  description,
  requireReason = false,
  reasonLabel = "Reason",
  onConfirm,
  onCancel,
  loading = false,
}: ConfirmActionDialogProps) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const isLoading = loading || busy;

  async function handleConfirm() {
    if (requireReason && reason.trim().length < 5) {
      setError("Please enter at least 5 characters.");
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await onConfirm(reason.trim());
      setReason("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  function handleCancel() {
    setReason("");
    setError(null);
    onCancel();
  }

  return (
    <Dialog
      open={open}
      onClose={handleCancel}
      title={title}
      description={description}
      footer={
        <>
          <Button variant="secondary" onClick={handleCancel} disabled={isLoading}>
            Cancel
          </Button>
          <Button onClick={handleConfirm} loading={isLoading} disabled={isLoading}>
            Confirm
          </Button>
        </>
      }
    >
      {requireReason && (
        <Field
          label={reasonLabel}
          htmlFor="confirm-reason"
          error={error}
          required
        >
          <Textarea
            id="confirm-reason"
            value={reason}
            onChange={(e) => setReason(e.currentTarget.value)}
            placeholder="Enter a reason…"
            rows={3}
            disabled={isLoading}
          />
        </Field>
      )}
      {!requireReason && error && (
        <p role="alert" className="text-xs font-medium text-danger-600">
          {error}
        </p>
      )}
    </Dialog>
  );
}
