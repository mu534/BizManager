import type { Metadata } from "next";
import Link from "next/link";
import { adminPageGuard } from "@server/auth/require-admin-page";
import { prisma } from "@server/db/prisma";
import {
  PageHeader,
  Card,
  TableWrap,
  Table,
  Th,
  Td,
  Badge,
  Pagination,
} from "@components/ui/primitives";
import { StatusBadge } from "@components/admin/StatusBadge";
import { FilterBar } from "@components/admin/FilterBar";
import { formatDate, formatDateTime } from "@components/ui/format";
import { PaymentActions } from "./PaymentActions";
import type { SubscriptionPaymentMethod } from "@prisma/client";
import {
  IconReceipt,
  IconCheck,
  IconClose,
  IconAlert,
} from "@components/ui/icons";

export const metadata: Metadata = { title: "Payments" };
export const instant = false;

const PAGE_SIZE = 20;

function formatMinor(minor: number, currency: string) {
  return `${currency} ${(minor / 100).toFixed(2)}`;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function formatMethod(method: string) {
  return method === "TELEBIRR" ? "TeleBirr" : method.replace("_", " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export default async function AdminPaymentsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const admin = await adminPageGuard(["SUPER_ADMIN", "FINANCE"]);
  const sp = await searchParams;

  const q = sp.q?.trim() ?? "";
  const ref = sp.ref?.trim() ?? "";
  const method = (sp.method as SubscriptionPaymentMethod | "") || "";
  const statusFilter = (sp.status as "PENDING" | "APPROVED" | "REJECTED" | "") || "";
  const from = sp.from?.trim() ?? "";
  const to = sp.to?.trim() ?? "";
  const page = Math.max(1, parseInt(sp.page ?? "1", 10));

  // Build shared where for filtering (applied to reviewed section)
  const searchWhere = q
    ? { business: { name: { contains: q, mode: "insensitive" as const } } }
    : {};
  const refWhere = ref ? { reference: { contains: ref, mode: "insensitive" as const } } : {};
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

  // Summary counts (un-filtered, real totals)
  const [pendingCount, approvedCount, rejectedCount] = await Promise.all([
    prisma.subscriptionPayment.count({ where: { status: "PENDING" } }),
    prisma.subscriptionPayment.count({ where: { status: "APPROVED" } }),
    prisma.subscriptionPayment.count({ where: { status: "REJECTED" } }),
  ]);

  // Pending amount (sum all pending amountMinor per currency)
  const pendingAmounts = await prisma.subscriptionPayment.groupBy({
    by: ["currency"],
    where: { status: "PENDING" },
    _sum: { amountMinor: true },
  });

  // Pending payments (always show all pending, unfiltered — it's the review queue)
  const pendingPayments = await prisma.subscriptionPayment.findMany({
    where: {
      status: "PENDING",
      ...searchWhere,
      ...refWhere,
      ...methodWhere,
      ...dateWhere,
    },
    orderBy: { createdAt: "asc" },
    include: {
      business: { select: { id: true, name: true } },
      plan: { select: { displayName: true } },
      submittedBy: { select: { name: true, email: true } },
    },
  });

  // Reviewed payments (paginated, with filters)
  const reviewedWhere = {
    status: { in: ["APPROVED", "REJECTED"] as ("APPROVED" | "REJECTED")[] },
    ...searchWhere,
    ...refWhere,
    ...methodWhere,
    ...dateWhere,
    ...(statusFilter && statusFilter !== "PENDING" ? { status: statusFilter as "APPROVED" | "REJECTED" } : {}),
  };

  const [reviewedTotal, reviewed] = await Promise.all([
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
        billingPeriod: true,
        reviewedAt: true,
        rejectionReason: true,
        business: { select: { id: true, name: true } },
        plan: { select: { displayName: true } },
        submittedBy: { select: { name: true } },
        reviewedBy: { select: { name: true } },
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

  const hasFilters = !!(q || ref || method || from || to || statusFilter);
  const clearHref = "/admin/payments";

  return (
    <div className="space-y-6">
      {/* ── Page header ────────────────────────────────────── */}
      <PageHeader
        title="Payment Review"
        description="Manual subscription payments submitted via TeleBirr or bank transfer"
        actions={
          pendingCount > 0 ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-warning-50 px-3 py-1 text-xs font-semibold text-warning-700 ring-1 ring-warning-200">
              <span className="h-1.5 w-1.5 rounded-full bg-warning-500" />
              {pendingCount} pending review
            </span>
          ) : undefined
        }
      />

      {/* ── Summary metrics ────────────────────────────────── */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-line bg-surface p-4 shadow-card">
          <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-lg bg-warning-50 text-warning-600">
            <IconAlert size={16} />
          </div>
          <p className="text-[13px] font-medium text-ink-500">Pending review</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-ink-900">{pendingCount}</p>
          {pendingAmounts.length > 0 && (
            <p className="mt-0.5 text-xs text-ink-400">
              {pendingAmounts.map((a) => formatMinor(a._sum.amountMinor ?? 0, a.currency)).join(" · ")}
            </p>
          )}
        </div>

        <div className="rounded-xl border border-line bg-surface p-4 shadow-card">
          <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-lg bg-success-50 text-success-600">
            <IconCheck size={16} />
          </div>
          <p className="text-[13px] font-medium text-ink-500">Approved</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-ink-900">{approvedCount.toLocaleString()}</p>
        </div>

        <div className="rounded-xl border border-line bg-surface p-4 shadow-card">
          <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-lg bg-danger-50 text-danger-600">
            <IconClose size={16} />
          </div>
          <p className="text-[13px] font-medium text-ink-500">Rejected</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-ink-900">{rejectedCount.toLocaleString()}</p>
        </div>

        <div className="rounded-xl border border-line bg-surface p-4 shadow-card">
          <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
            <IconReceipt size={16} />
          </div>
          <p className="text-[13px] font-medium text-ink-500">Total payments</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-ink-900">
            {(pendingCount + approvedCount + rejectedCount).toLocaleString()}
          </p>
        </div>
      </div>

      {/* ── Filter toolbar ─────────────────────────────────── */}
      <div className="rounded-xl border border-line bg-surface px-4 py-3 shadow-card">
        <div className="flex flex-wrap items-center gap-2">
          <FilterBar
            searchKey="q"
            searchPlaceholder="Business name…"
            selects={[]}
            className="contents"
          />
          {/* Reference search */}
          <form method="get" className="contents">
            {q && <input type="hidden" name="q" value={q} />}
            {method && <input type="hidden" name="method" value={method} />}
            {statusFilter && <input type="hidden" name="status" value={statusFilter} />}
            {from && <input type="hidden" name="from" value={from} />}
            {to && <input type="hidden" name="to" value={to} />}
            <input
              type="search"
              name="ref"
              defaultValue={ref}
              placeholder="Reference…"
              className="h-9 w-36 min-w-0 rounded-control border border-line-strong bg-surface px-2.5 text-[13px] text-ink-900 placeholder:text-ink-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/25"
            />
          </form>
          <FilterBar
            searchKey="__unused__"
            selects={[
              {
                key: "method",
                label: "Method",
                options: [
                  { value: "TELEBIRR", label: "TeleBirr" },
                  { value: "BANK_TRANSFER", label: "Bank transfer" },
                ],
              },
              {
                key: "status",
                label: "Status",
                options: [
                  { value: "PENDING", label: "Pending" },
                  { value: "APPROVED", label: "Approved" },
                  { value: "REJECTED", label: "Rejected" },
                ],
              },
            ]}
            className="contents"
          />
          {/* Date range */}
          <form method="get" className="flex items-center gap-1.5">
            {q && <input type="hidden" name="q" value={q} />}
            {ref && <input type="hidden" name="ref" value={ref} />}
            {method && <input type="hidden" name="method" value={method} />}
            {statusFilter && <input type="hidden" name="status" value={statusFilter} />}
            <input
              type="date"
              name="from"
              defaultValue={from}
              aria-label="From date"
              className="h-9 rounded-control border border-line-strong bg-surface px-2 text-[13px] text-ink-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/25"
            />
            <span className="text-xs text-ink-400">–</span>
            <input
              type="date"
              name="to"
              defaultValue={to}
              aria-label="To date"
              className="h-9 rounded-control border border-line-strong bg-surface px-2 text-[13px] text-ink-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/25"
            />
            <button
              type="submit"
              className="h-9 rounded-control border border-line-strong bg-surface px-2.5 text-[13px] font-medium text-ink-700 hover:bg-ink-50"
            >
              Apply
            </button>
          </form>
          {hasFilters && (
            <a
              href={clearHref}
              className="h-9 inline-flex items-center rounded-control px-2.5 text-[13px] text-ink-500 hover:text-ink-900 hover:bg-ink-50"
            >
              Clear filters
            </a>
          )}
        </div>
      </div>

      {/* ── Pending review queue ───────────────────────────── */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-[15px] font-semibold text-ink-900">Pending review</h2>
            <p className="text-[13px] text-ink-500">
              {pendingPayments.length === 0
                ? "No payments waiting for review"
                : `${pendingPayments.length} payment${pendingPayments.length === 1 ? "" : "s"} awaiting decision`}
            </p>
          </div>
        </div>

        {pendingPayments.length === 0 ? (
          <div className="flex items-center gap-4 rounded-xl border border-dashed border-line bg-ink-50/50 px-6 py-5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-success-50 text-success-600">
              <IconCheck size={20} />
            </div>
            <div>
              <p className="text-sm font-semibold text-ink-800">Review queue is empty</p>
              <p className="text-[13px] text-ink-500">
                {hasFilters
                  ? "No pending payments match the current filters."
                  : "All payments have been reviewed. New submissions will appear here."}
              </p>
            </div>
          </div>
        ) : (
          <Card>
            <TableWrap>
              <Table>
                <thead>
                  <tr>
                    <Th>Business</Th>
                    <Th>Submitted by</Th>
                    <Th>Plan</Th>
                    <Th>Billing</Th>
                    <Th>Method</Th>
                    <Th>Reference</Th>
                    <Th align="right">Amount</Th>
                    <Th>Evidence</Th>
                    <Th>Submitted</Th>
                    {admin.role !== "SUPPORT" && <Th>Actions</Th>}
                  </tr>
                </thead>
                <tbody>
                  {pendingPayments.map((p) => (
                    <tr key={p.id} className="hover:bg-brand-50/30">
                      <Td>
                        <Link
                          href={`/admin/businesses/${p.business.id}`}
                          className="font-semibold text-ink-900 hover:text-brand-700 hover:underline"
                        >
                          {p.business.name}
                        </Link>
                      </Td>
                      <Td className="text-ink-600">
                        <span title={p.submittedBy.email ?? undefined}>{p.submittedBy.name}</span>
                      </Td>
                      <Td>{p.plan.displayName}</Td>
                      <Td>
                        <span className="capitalize text-ink-600">{p.billingPeriod.toLowerCase()}</span>
                      </Td>
                      <Td>
                        <Badge tone="neutral">{formatMethod(p.method)}</Badge>
                      </Td>
                      <Td>
                        <span className="font-mono text-xs text-ink-700">{p.reference}</span>
                      </Td>
                      <Td align="right">
                        <span className="font-semibold tabular-nums text-ink-900">
                          {formatMinor(p.amountMinor, p.currency)}
                        </span>
                      </Td>
                      <Td>
                        {p.evidenceBytes != null ? (
                          <a
                            href={`/api/payments/${p.id}/evidence`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[13px] font-medium text-brand-700 hover:underline"
                            title={p.evidenceContentType ?? undefined}
                          >
                            <IconReceipt size={13} />
                            View ({formatBytes(p.evidenceBytes)})
                          </a>
                        ) : (
                          <span className="text-[13px] text-ink-400">None</span>
                        )}
                      </Td>
                      <Td className="text-[13px] text-ink-500">{formatDate(p.createdAt)}</Td>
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
          </Card>
        )}
      </section>

      {/* ── Reviewed payments ──────────────────────────────── */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-[15px] font-semibold text-ink-900">Reviewed payments</h2>
            <p className="text-[13px] text-ink-500">
              {reviewedTotal === 0
                ? hasFilters
                  ? "No reviewed payments match the current filters"
                  : "No payments have been reviewed yet"
                : `${reviewedTotal.toLocaleString()} payment${reviewedTotal === 1 ? "" : "s"}`}
            </p>
          </div>
        </div>

        {reviewed.length === 0 ? (
          <div className="flex items-center gap-4 rounded-xl border border-dashed border-line bg-ink-50/50 px-6 py-5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
              <IconReceipt size={20} />
            </div>
            <div>
              <p className="text-sm font-semibold text-ink-800">
                {hasFilters ? "No matches" : "No reviewed payments yet"}
              </p>
              <p className="text-[13px] text-ink-500">
                {hasFilters
                  ? "Try adjusting your filters to see more results."
                  : "Approved and rejected payments will appear here after review."}
              </p>
            </div>
          </div>
        ) : (
          <Card>
            <TableWrap>
              <Table>
                <thead>
                  <tr>
                    <Th>Business</Th>
                    <Th>Submitted by</Th>
                    <Th>Plan</Th>
                    <Th>Billing</Th>
                    <Th>Method</Th>
                    <Th>Reference</Th>
                    <Th align="right">Amount</Th>
                    <Th>Status</Th>
                    <Th>Reviewed</Th>
                    <Th>By</Th>
                  </tr>
                </thead>
                <tbody>
                  {reviewed.map((p) => (
                    <tr key={p.id} className="hover:bg-ink-50">
                      <Td>
                        <Link
                          href={`/admin/businesses/${p.business.id}`}
                          className="font-semibold text-ink-900 hover:text-brand-700 hover:underline"
                        >
                          {p.business.name}
                        </Link>
                      </Td>
                      <Td className="text-ink-600">{p.submittedBy.name}</Td>
                      <Td>{p.plan.displayName}</Td>
                      <Td>
                        <span className="capitalize text-ink-600">{p.billingPeriod.toLowerCase()}</span>
                      </Td>
                      <Td>
                        <Badge tone="neutral">{formatMethod(p.method)}</Badge>
                      </Td>
                      <Td>
                        <span className="font-mono text-xs text-ink-700">{p.reference}</span>
                      </Td>
                      <Td align="right">
                        <span className="tabular-nums text-ink-800">
                          {formatMinor(p.amountMinor, p.currency)}
                        </span>
                      </Td>
                      <Td>
                        <div className="flex flex-col gap-0.5">
                          <StatusBadge status={p.status} />
                          {p.status === "REJECTED" && p.rejectionReason && (
                            <span
                              className="max-w-[180px] truncate text-[11px] text-ink-400"
                              title={p.rejectionReason}
                            >
                              {p.rejectionReason}
                            </span>
                          )}
                        </div>
                      </Td>
                      <Td className="text-[13px] text-ink-500">
                        {p.reviewedAt ? formatDateTime(p.reviewedAt) : "—"}
                      </Td>
                      <Td className="text-[13px] text-ink-500">{p.reviewedBy?.name ?? "—"}</Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </TableWrap>
            <Pagination
              page={page}
              pageSize={PAGE_SIZE}
              total={reviewedTotal}
              prevHref={prevHref}
              nextHref={nextHref}
            />
          </Card>
        )}
      </section>
    </div>
  );
}
