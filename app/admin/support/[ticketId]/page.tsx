import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { adminPageGuard } from "@server/auth/require-admin-page";
import { adminGetTicket } from "@server/services/support.service";
import {
  Card,
  CardHeader,
  PageHeader,
} from "@components/ui/primitives";
import { StatusBadge } from "@components/admin/StatusBadge";
import { TicketThread } from "@components/support/ticket-thread";
import { formatDateTime } from "@components/ui/format";
import { TicketAdminActions } from "./TicketAdminActions";

export const metadata: Metadata = { title: "Support ticket" };
export const instant = false;

export default async function AdminTicketDetailPage({
  params,
}: {
  params: Promise<{ ticketId: string }>;
}) {
  const admin = await adminPageGuard(["SUPER_ADMIN", "SUPPORT"]);
  const { ticketId } = await params;

  let ticket;
  try {
    ticket = await adminGetTicket(ticketId);
  } catch {
    notFound();
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title={ticket.subject}
        breadcrumbs={[
          { label: "Support", href: "/admin/support" },
          { label: ticket.subject },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <StatusBadge status={ticket.status} />
          </div>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Ticket metadata */}
        <Card className="p-4 space-y-2">
          <p className="text-[13px] font-semibold text-ink-500 uppercase tracking-wide">Details</p>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between gap-2">
              <dt className="text-ink-500">Business</dt>
              <dd className="font-medium text-ink-900">{ticket.businessName ?? "—"}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-ink-500">Opened by</dt>
              <dd className="font-medium text-ink-900">{ticket.createdByName ?? "—"}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-ink-500">Created</dt>
              <dd className="text-ink-600">{formatDateTime(ticket.createdAt)}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-ink-500">Updated</dt>
              <dd className="text-ink-600">{formatDateTime(ticket.updatedAt)}</dd>
            </div>
          </dl>
          <div className="pt-2">
            <TicketAdminActions
              ticketId={ticket.id}
              currentStatus={ticket.status}
              adminUserId={admin.userId}
            />
          </div>
        </Card>

        {/* Thread */}
        <Card className="lg:col-span-2">
          <CardHeader
            title="Conversation"
            description={`${ticket.messages.length} message${ticket.messages.length === 1 ? "" : "s"}`}
            action={
              <Link href="/admin/support" className="text-xs text-brand-700 hover:underline">
                ← All tickets
              </Link>
            }
          />
          <div className="p-4">
            {ticket.messages.length === 0 ? (
              <p className="text-sm text-ink-500">No messages yet.</p>
            ) : (
              <TicketThread messages={ticket.messages} />
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
