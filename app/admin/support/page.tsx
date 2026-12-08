import type { Metadata } from "next";
import Link from "next/link";
import { adminPageGuard } from "@server/auth/require-admin-page";
import { adminListTickets } from "@server/services/support.service";
import {
  Card,
  PageHeader,
  TableWrap,
  Table,
  Th,
  Td,
  LinkTabs,
} from "@components/ui/primitives";
import { StatusBadge } from "@components/admin/StatusBadge";
import { AdminEmptyState } from "@components/admin/AdminEmptyState";
import { formatDateTime } from "@components/ui/format";
import type { TicketStatus } from "@shared/support-rules";
import { isTicketStatus } from "@shared/support-rules";

export const metadata: Metadata = { title: "Support" };
export const instant = false;

export default async function AdminSupportPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  await adminPageGuard(["SUPER_ADMIN", "SUPPORT"]);
  const sp = await searchParams;

  const rawStatus = sp.status ?? "";
  const statusFilter: TicketStatus | undefined = isTicketStatus(rawStatus)
    ? rawStatus
    : undefined;

  const tickets = await adminListTickets(statusFilter);

  const tabs = [
    { label: "Open & in progress", href: "/admin/support", active: !statusFilter },
    { label: "Resolved", href: "/admin/support?status=RESOLVED", active: statusFilter === "RESOLVED" },
    { label: "Closed", href: "/admin/support?status=CLOSED", active: statusFilter === "CLOSED" },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title="Support"
        description="Customer support requests"
      />

      <LinkTabs items={tabs} />

      <Card>
        <TableWrap>
          <Table>
            <thead>
              <tr>
                <Th>Subject</Th>
                <Th>Business</Th>
                <Th>Opened by</Th>
                <Th>Status</Th>
                <Th>Last activity</Th>
              </tr>
            </thead>
            <tbody>
              {tickets.length === 0 ? (
                <tr>
                  <Td colSpan={5}>
                    <AdminEmptyState
                      title="No tickets"
                      description={statusFilter ? `No ${statusFilter.toLowerCase()} tickets.` : "No open tickets."}
                    />
                  </Td>
                </tr>
              ) : (
                tickets.map((t) => (
                  <tr key={t.id} className="hover:bg-ink-50">
                    <Td>
                      <Link
                        href={`/admin/support/${t.id}`}
                        className="font-medium text-ink-900 hover:text-brand-700 hover:underline"
                      >
                        {t.subject}
                      </Link>
                    </Td>
                    <Td className="text-ink-600">{t.businessName ?? "—"}</Td>
                    <Td className="text-ink-600">{t.createdByName ?? "—"}</Td>
                    <Td><StatusBadge status={t.status} /></Td>
                    <Td className="text-ink-500">{formatDateTime(t.updatedAt)}</Td>
                  </tr>
                ))
              )}
            </tbody>
          </Table>
        </TableWrap>
      </Card>
    </div>
  );
}
