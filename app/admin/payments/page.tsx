import type { Metadata } from "next";
import Link from "next/link";
import { adminPageGuard } from "@server/auth/require-admin-page";
import {
  listPendingPayments,
  listRecentReviewedPayments,
} from "@server/services/subscription-payment.service";
import {
  Card,
  CardHeader,
  PageHeader,
  TableWrap,
  Table,
  Th,
  Td,
  Badge,
} from "@components/ui/primitives";
import { StatusBadge } from "@components/admin/StatusBadge";
import { AdminEmptyState } from "@components/admin/AdminEmptyState";
import { formatDate, formatDateTime } from "@components/ui/format";
import { PaymentActions } from "./PaymentActions";

export const metadata: Metadata = { title: "Payments" };
export const instant = false;

function formatMinor(minor: number, currency: string) {
  return `${currency} ${(minor / 100).toFixed(2)}`;
}

export default async function AdminPaymentsPage() {
  const admin = await adminPageGuard(["SUPER_ADMIN", "FINANCE"]);

  const [pending, reviewed] = await Promise.all([
    listPendingPayments(),
    listRecentReviewedPayments(),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payments"
        description="Manual subscription payment submissions requiring review"
      />

      {/* Pending */}
      <Card>
        <CardHeader
          title="Pending review"
          description={
            pending.length === 0
              ? "No pending payments"
              : `${pending.length} waiting`
          }
        />
        {pending.length === 0 ? (
          <AdminEmptyState title="All clear" description="No payments are waiting for review." />
        ) : (
          <TableWrap>
            <Table>
              <thead>
                <tr>
                  <Th>Business</Th>
                  <Th>Plan</Th>
                  <Th>Period</Th>
                  <Th>Method</Th>
                  <Th>Reference</Th>
                  <Th align="right">Amount</Th>
                  <Th>Submitted</Th>
                  <Th>By</Th>
                  {admin.role !== "SUPPORT" && <Th>Actions</Th>}
                </tr>
              </thead>
              <tbody>
                {pending.map((p) => (
                  <tr key={p.id} className="hover:bg-ink-50">
                    <Td>
                      <Link
                        href={`/admin/businesses/${p.business.id}`}
                        className="font-medium text-ink-900 hover:text-brand-700 hover:underline"
                      >
                        {p.business.name}
                      </Link>
                    </Td>
                    <Td>{p.plan.displayName}</Td>
                    <Td>{p.billingPeriod.toLowerCase()}</Td>
                    <Td>
                      <Badge tone="neutral">
                        {p.method.replace("_", " ").toLowerCase()}
                      </Badge>
                    </Td>
                    <Td className="font-mono text-xs">{p.reference}</Td>
                    <Td align="right" className="font-semibold tabular-nums">
                      {formatMinor(p.amountMinor, p.currency)}
                    </Td>
                    <Td className="text-ink-500">{formatDate(p.createdAt)}</Td>
                    <Td className="text-ink-600">{p.submittedBy.name}</Td>
                    {admin.role !== "SUPPORT" && (
                      <Td>
                        <PaymentActions paymentId={p.id} />
                      </Td>
                    )}
                  </tr>
                ))}
              </tbody>
            </Table>
          </TableWrap>
        )}
      </Card>

      {/* Recently reviewed */}
      <Card>
        <CardHeader title="Recently reviewed" description="Last 25 decisions" />
        {reviewed.length === 0 ? (
          <p className="px-5 py-5 text-sm text-ink-500">No reviewed payments yet.</p>
        ) : (
          <TableWrap>
            <Table>
              <thead>
                <tr>
                  <Th>Business</Th>
                  <Th>Plan</Th>
                  <Th>Status</Th>
                  <Th>Reviewed</Th>
                </tr>
              </thead>
              <tbody>
                {reviewed.map((p) => (
                  <tr key={p.id} className="hover:bg-ink-50">
                    <Td>
                      <span className="font-medium text-ink-900">{p.business.name}</span>
                    </Td>
                    <Td>{p.plan.displayName}</Td>
                    <Td><StatusBadge status={p.status} /></Td>
                    <Td className="text-ink-500">
                      {p.reviewedAt ? formatDateTime(p.reviewedAt) : "—"}
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </TableWrap>
        )}
      </Card>
    </div>
  );
}
