import type { Metadata } from "next";
import Link from "next/link";
import { adminPageGuard } from "@server/auth/require-admin-page";
import { listPendingPayments } from "@server/services/subscription-payment.service";
import { prisma } from "@server/db/prisma";
import {
  Card,
  CardHeader,
  PageHeader,
  TableWrap,
  Table,
  Th,
  Td,
  Badge,
  Pagination,
} from "@components/ui/primitives";
import { FilterBar } from "@components/admin/FilterBar";
import { StatusBadge } from "@components/admin/StatusBadge";
import { AdminEmptyState } from "@components/admin/AdminEmptyState";
import { formatDate, formatDateTime } from "@components/ui/format";
import { PaymentActions } from "./PaymentActions";
import type { SubscriptionPaymentMethod } from "@prisma/client";

export const metadata: Metadata = { title: "Payments" };
export const instant = false;

const PAGE_SIZE = 20;

function formatMinor(minor: number, currency: string) {
  return `${currency} ${(minor / 100).toFixed(2)}`;
}

function formatBytes(bytes: number): string {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

export default async function AdminPaymentsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const admin = await adminPageGuard(["SUPER_ADMIN", "FINANCE"]);
  const sp = await searchParams;

  const q = sp.q?.trim() ?? "";
  const method = (sp.method as SubscriptionPaymentMethod | "") || "";
  const from = sp.from?.trim() ?? "";
  const to = sp.to?.trim() ?? "";
  const page = Math.max(1, parseInt(sp.page ?? "1", 10));

  const searchWhere = q
    ? { business: { name: { contains: q, mode: "insensitive" as const } } }
    : {};

  const methodWhere = method ? { method: method as SubscriptionPaymentMethod } : {};

  const dateWhere =
    from || to
      ? {
          createdAt: {
            ...(from ? { gte: new Date(from) } : {}),
            ...(to ? { lte: new Date(to) } : {}),
          },
        }
      : {};

  const reviewedWhere = {
    status: { in: ["APPROVED", "REJECTED"] as ("APPROVED" | "REJECTED")[] },
    ...searchWhere,
    ...methodWhere,
    ...dateWhere,
  };

  const [pending, reviewedTotal, reviewed] = await Promise.all([
    listPendingPayments(),
    prisma.subscriptionPayment.count({ where: reviewedWhere }),
    prisma.subscriptionPayment.findMany({
      where: reviewedWhere,
      orderBy: { reviewedAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        status: true,
        method: true,
        reference: true,
        amountMinor: true,
        currency: true,
        reviewedAt: true,
        business: { select: { id: true, name: true } },
        plan: { select: { displayName: true } },
      },
    }),
  ]);

  function hrefFor(p: number) {
    const params = new URLSearchParams(sp);
    params.set("page", String(p));
    return `/admin/payments?${params.toString()}`;
  }
  const reviewedPages = Math.ceil(reviewedTotal / PAGE_SIZE);
  const prevHref = page > 1 ? hrefFor(page - 1) : undefined;
  const nextHref = page < reviewedPages ? hrefFor(page + 1) : undefined;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payments"
        description="Manual subscription payment submissions requiring review"
      />

      <FilterBar
        searchKey="q"
        searchPlaceholder="Search business name…"
        selects={[
          {
            key: "method",
            label: "Method",
            options: [
              { value: "TELEBIRR", label: "TeleBirr" },
              { value: "BANK_TRANSFER", label: "Bank transfer" },
            ],
          },
        ]}
      />

      {/* Date range filters */}
      <form method="get" className="flex flex-wrap items-center gap-3">
        {q && <input type="hidden" name="q" value={q} />}
        {method && <input type="hidden" name="method" value={method} />}
        <label className="flex items-center gap-1.5 text-sm text-ink-600">
          From
          <input
            type="date"
            name="from"
            defaultValue={from}
            className="h-8 rounded-control border border-line bg-surface px-2.5 text-[13px] text-ink-900 focus:outline-none focus:ring-2 focus:ring-brand-600/40"
          />
        </label>
        <label className="flex items-center gap-1.5 text-sm text-ink-600">
          To
          <input
            type="date"
            name="to"
            defaultValue={to}
            className="h-8 rounded-control border border-line bg-surface px-2.5 text-[13px] text-ink-900 focus:outline-none focus:ring-2 focus:ring-brand-600/40"
          />
        </label>
        <button
          type="submit"
          className="h-8 rounded-control border border-line-strong bg-surface px-3 text-[13px] font-medium text-ink-700 hover:bg-ink-50"
        >
          Apply dates
        </button>
        {(from || to) && (
          <a
            href={`/admin/payments?${new URLSearchParams({ ...(q ? { q } : {}), ...(method ? { method } : {}) }).toString()}`}
            className="text-[13px] text-brand-700 hover:underline"
          >
            Clear dates
          </a>
        )}
      </form>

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
                  <Th>Evidence</Th>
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
                    <Td className="text-xs text-ink-600">
                      {p.evidenceBytes != null ? (
                        <span title={p.evidenceContentType ?? undefined}>
                          Evidence on file ({formatBytes(p.evidenceBytes)})
                        </span>
                      ) : (
                        <span className="text-ink-400">No evidence</span>
                      )}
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

      {/* Reviewed (paginated) */}
      <Card>
        <CardHeader
          title="Reviewed payments"
          description={
            reviewedTotal === 0
              ? "No reviewed payments"
              : `${reviewedTotal.toLocaleString()} payment${reviewedTotal === 1 ? "" : "s"}`
          }
        />
        {reviewed.length === 0 ? (
          <AdminEmptyState title="No reviewed payments" description="Approved and rejected payments will appear here." />
        ) : (
          <TableWrap>
            <Table>
              <thead>
                <tr>
                  <Th>Business</Th>
                  <Th>Plan</Th>
                  <Th>Method</Th>
                  <Th>Reference</Th>
                  <Th align="right">Amount</Th>
                  <Th>Status</Th>
                  <Th>Reviewed</Th>
                </tr>
              </thead>
              <tbody>
                {reviewed.map((p) => (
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
                    <Td>
                      <Badge tone="neutral">
                        {p.method.replace("_", " ").toLowerCase()}
                      </Badge>
                    </Td>
                    <Td className="font-mono text-xs">{p.reference}</Td>
                    <Td align="right" className="tabular-nums">
                      {formatMinor(p.amountMinor, p.currency)}
                    </Td>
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
        <Pagination page={page} pageSize={PAGE_SIZE} total={reviewedTotal} prevHref={prevHref} nextHref={nextHref} />
      </Card>
    </div>
  );
}
