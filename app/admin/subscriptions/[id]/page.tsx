import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { adminPageGuard } from "@server/auth/require-admin-page";
import { prisma } from "@server/db/prisma";
import {
  decideAccess,
  graceEnd,
  GRACE_PERIOD_DAYS,
} from "@shared/subscription-access";
import type { AccessState } from "@shared/subscription-access";
import {
  PageHeader,
  Card,
  CardHeader,
  TableWrap,
  Table,
  Th,
  Td,
  Badge,
} from "@components/ui/primitives";
import { StatusBadge } from "@components/admin/StatusBadge";
import { formatDate, formatDateTime } from "@components/ui/format";
import { IconReceipt, IconUsers } from "@components/ui/icons";

export const metadata: Metadata = { title: "Subscription detail" };
export const instant = false;

// ── Local helpers (copied from payments list page) ────────────────────────

function formatMinor(minor: number, currency: string) {
  return `${currency} ${(minor / 100).toFixed(2)}`;
}

function formatMethod(method: string) {
  return method === "TELEBIRR"
    ? "TeleBirr"
    : method.replace("_", " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

// ── Access display maps (same as list page) ───────────────────────────────

type AccessTone = "success" | "warning" | "danger" | "neutral";
const ACCESS_TONE: Record<AccessState, AccessTone> = {
  ACTIVE: "success",
  GRACE: "warning",
  READ_ONLY: "danger",
  NONE: "danger",
  CANCELLED: "neutral",
  SUSPENDED: "danger",
};
const ACCESS_LABEL: Record<AccessState, string> = {
  ACTIVE: "Active",
  GRACE: `Grace (${GRACE_PERIOD_DAYS}d)`,
  READ_ONLY: "Read-only",
  NONE: "No access",
  CANCELLED: "Cancelled",
  SUSPENDED: "Suspended",
};

// ── Page ─────────────────────────────────────────────────────────────────

export default async function AdminSubscriptionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await adminPageGuard(["SUPER_ADMIN", "FINANCE", "SUPPORT"]);
  const { id } = await params;

  const sub = await prisma.subscription.findUnique({
    where: { id },
    select: {
      id: true,
      status: true,
      billingPeriod: true,
      currentPeriodStart: true,
      currentPeriodEnd: true,
      trialEndsAt: true,
      cancelledAt: true,
      createdAt: true,
      business: { select: { id: true, name: true, status: true } },
      plan: { select: { name: true, displayName: true } },
    },
  });

  if (!sub) notFound();

  const now = new Date();
  const access = decideAccess(sub, sub.business.status !== "ACTIVE", now);
  const graceEndsAt = graceEnd(sub.currentPeriodEnd);

  const payments = await prisma.subscriptionPayment.findMany({
    where: { businessId: sub.business.id },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      id: true,
      status: true,
      method: true,
      reference: true,
      amountMinor: true,
      currency: true,
      billingPeriod: true,
      createdAt: true,
      reviewedAt: true,
      rejectionReason: true,
      plan: { select: { displayName: true } },
      submittedBy: { select: { name: true } },
      reviewedBy: { select: { name: true } },
    },
  });

  return (
    <div className="space-y-6">
      {/* ── Page header ───────────────────────────────────── */}
      <PageHeader
        title={sub.business.name}
        breadcrumbs={[
          { label: "Subscriptions", href: "/admin/subscriptions" },
          { label: sub.business.name },
        ]}
      />

      {/* ── Subscription details ──────────────────────────── */}
      <Card>
        <CardHeader title="Subscription details" />
        <dl className="grid grid-cols-1 gap-y-3 px-5 py-4 sm:grid-cols-2 sm:gap-x-6">
          <div>
            <dt className="text-[12px] font-semibold uppercase tracking-wide text-ink-400">
              Business
            </dt>
            <dd className="mt-0.5 text-sm text-ink-800">
              <Link
                href={`/admin/businesses/${sub.business.id}`}
                className="font-medium text-brand-700 hover:underline"
              >
                {sub.business.name}
              </Link>
            </dd>
          </div>
          <div>
            <dt className="text-[12px] font-semibold uppercase tracking-wide text-ink-400">
              Plan
            </dt>
            <dd className="mt-0.5 text-sm text-ink-800">{sub.plan.displayName}</dd>
          </div>
          <div>
            <dt className="text-[12px] font-semibold uppercase tracking-wide text-ink-400">
              Status
            </dt>
            <dd className="mt-0.5">
              <StatusBadge status={sub.status} />
            </dd>
          </div>
          <div>
            <dt className="text-[12px] font-semibold uppercase tracking-wide text-ink-400">
              Access
            </dt>
            <dd className="mt-0.5">
              <Badge tone={ACCESS_TONE[access.state]}>
                {ACCESS_LABEL[access.state]}
              </Badge>
            </dd>
          </div>
          <div>
            <dt className="text-[12px] font-semibold uppercase tracking-wide text-ink-400">
              Billing period
            </dt>
            <dd className="mt-0.5 text-sm capitalize text-ink-800">
              {sub.billingPeriod ? sub.billingPeriod.toLowerCase() : "—"}
            </dd>
          </div>
          <div>
            <dt className="text-[12px] font-semibold uppercase tracking-wide text-ink-400">
              Period start
            </dt>
            <dd className="mt-0.5 text-sm text-ink-800">
              {formatDate(sub.currentPeriodStart)}
            </dd>
          </div>
          <div>
            <dt className="text-[12px] font-semibold uppercase tracking-wide text-ink-400">
              Period end
            </dt>
            <dd className="mt-0.5 text-sm text-ink-800">
              {formatDate(sub.currentPeriodEnd)}
            </dd>
          </div>
          <div>
            <dt className="text-[12px] font-semibold uppercase tracking-wide text-ink-400">
              Grace ends
            </dt>
            <dd className="mt-0.5 text-sm text-ink-800">{formatDate(graceEndsAt)}</dd>
          </div>
          {sub.trialEndsAt && (
            <div>
              <dt className="text-[12px] font-semibold uppercase tracking-wide text-ink-400">
                Trial ends
              </dt>
              <dd className="mt-0.5 text-sm text-ink-800">
                {formatDate(sub.trialEndsAt)}
              </dd>
            </div>
          )}
          {sub.cancelledAt && (
            <div>
              <dt className="text-[12px] font-semibold uppercase tracking-wide text-ink-400">
                Cancelled
              </dt>
              <dd className="mt-0.5 text-sm text-ink-800">
                {formatDate(sub.cancelledAt)}
              </dd>
            </div>
          )}
          <div>
            <dt className="text-[12px] font-semibold uppercase tracking-wide text-ink-400">
              Created
            </dt>
            <dd className="mt-0.5 text-sm text-ink-800">{formatDate(sub.createdAt)}</dd>
          </div>
        </dl>
      </Card>

      {/* ── Payment history ───────────────────────────────── */}
      <section className="mt-6">
        <h2 className="mb-3 flex items-center gap-2 text-[15px] font-semibold text-ink-900">
          <IconReceipt size={16} className="text-ink-400" />
          Payment history
        </h2>

        {payments.length === 0 ? (
          <div className="flex items-center gap-4 rounded-xl border border-dashed border-line bg-ink-50/50 px-6 py-5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
              <IconUsers size={20} />
            </div>
            <div>
              <p className="text-sm font-semibold text-ink-800">No payments yet</p>
              <p className="text-[13px] text-ink-500">
                Payments submitted by this business will appear here.
              </p>
            </div>
          </div>
        ) : (
          <Card>
            <TableWrap>
              <Table>
                <thead>
                  <tr>
                    <Th>Date</Th>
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
                  {payments.map((p) => (
                    <tr key={p.id} className="hover:bg-ink-50">
                      <Td className="text-[13px] text-ink-500">
                        {formatDate(p.createdAt)}
                      </Td>
                      <Td>{p.plan.displayName}</Td>
                      <Td>
                        <span className="capitalize text-ink-600">
                          {p.billingPeriod.toLowerCase()}
                        </span>
                      </Td>
                      <Td>
                        <Badge tone="neutral">{formatMethod(p.method)}</Badge>
                      </Td>
                      <Td>
                        <span className="font-mono text-xs text-ink-700">
                          {p.reference}
                        </span>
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
                      <Td className="text-[13px] text-ink-500">
                        {p.reviewedBy?.name ?? "—"}
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </TableWrap>
          </Card>
        )}
      </section>
    </div>
  );
}
