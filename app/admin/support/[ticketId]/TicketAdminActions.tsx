"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@components/ui/button";
import { Field, Textarea } from "@components/ui/field";
import { replyToTicketAction, setTicketStatusAction } from "./actions";
import type { TicketStatus } from "@shared/support-rules";
import { canAdminTransition } from "@shared/support-rules";

interface TicketAdminActionsProps {
  ticketId: string;
  currentStatus: TicketStatus;
  adminUserId: string;
}

export function TicketAdminActions({
  ticketId,
  currentStatus,
  adminUserId: _adminUserId,
}: TicketAdminActionsProps) {
  const router = useRouter();
  const [replyText, setReplyText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleReply() {
    if (replyText.trim().length < 2) {
      setError("Enter a reply.");
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await replyToTicketAction(ticketId, replyText.trim());
      setReplyText("");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send reply.");
    } finally {
      setBusy(false);
    }
  }

  async function handleStatus(to: TicketStatus) {
    setBusy(true);
    try {
      await setTicketStatusAction(ticketId, to);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update status.");
    } finally {
      setBusy(false);
    }
  }

  const isClosed = currentStatus === "CLOSED";

  return (
    <div className="space-y-3">
      {!isClosed && (
        <Field label="Reply" htmlFor="admin-reply">
          <Textarea
            id="admin-reply"
            value={replyText}
            onChange={(e) => setReplyText(e.currentTarget.value)}
            placeholder="Write a reply to the customer…"
            rows={3}
            disabled={busy}
          />
        </Field>
      )}
      {error && <p className="text-xs font-medium text-danger-600">{error}</p>}

      <div className="flex flex-wrap gap-2">
        {!isClosed && (
          <Button size="sm" onClick={handleReply} loading={busy} disabled={busy}>
            Send reply
          </Button>
        )}
        {(["IN_PROGRESS", "RESOLVED", "CLOSED"] as TicketStatus[]).map((to) => {
          if (!canAdminTransition(currentStatus, to)) return null;
          return (
            <Button
              key={to}
              variant="secondary"
              size="sm"
              onClick={() => handleStatus(to)}
              disabled={busy}
            >
              {to === "IN_PROGRESS"
                ? "Mark in progress"
                : to === "RESOLVED"
                ? "Mark resolved"
                : "Close ticket"}
            </Button>
          );
        })}
      </div>
    </div>
  );
}
