import Link from "next/link";
import { billingConfigured } from "@server/billing-config";
import { adminPageGuard } from "@server/auth/require-admin-page";
import { getPlatformMetrics } from "@server/services/platform-admin.service";
import { prisma } from "@server/db/prisma";
import {
  Alert,
  Card,
  CardHeader,
  PageHeader,
} from "@components/ui/primitives";
import { formatDate, formatDateTime } from "@components/ui/format";
import { StatCard } from "@components/admin/StatCard";
import { StatusBadge } from "@components/admin/StatusBadge";

export const instant = false;

export default async function AdminOverview() {
  await adminPageGuard(["SUPER_ADMIN"]);
  const m = await getPlatformMetrics();

  // Additional queries for the redesigned overview
  const [totalUsers, recentBusinesses, pendingPayments] = await Promise.all([
    prisma.user.count(),
    prisma.business.findMany({
      orderBy: { createdAt: "desc" },
      take: 5,
      select: {
        id: true,
        name: true,
        businessType: true,
        status: true,
        country: true,
        createdAt: true,
        members: {
          where: { role: "OWNER" },
          take: 1,
          select: { user: { select: { email: true, name: true } } },
        },
      },
    }),
    prisma.subscriptionPayment.findMany({
      where: { status: "PENDING" },
      orderBy: { createdAt: "asc" },
      take: 5,
      select: {
        id: true,
        createdAt: true,
        amountMinor: true,
        business: { select: { id: true, name: true } },
        plan: { select: { displayName: true } },
      },
    }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Overview"
        description="Recorded platform facts. Nothing here is estimated and no revenue totals are shown."
      />

      {/* ── Billing config warning ── */}
      {!billingConfigured() && (
        <Alert tone="danger" title="Payment details not configured">
          New owners cannot subscribe — they have no address to send money to.
          Set{" "}
          <code className="rounded bg-danger-50 px-1 font-mono text-[11px]">
            BILLING_TELEBIRR_NUMBER
          </code>{" "}
          and/or{" "}
          <code className="rounded bg-danger-50 px-1 font-mono text-[11px]">
            BILLING_BANK_NAME
          </code>{" "}
          +{" "}
          <code className="rounded bg-danger-50 px-1 font-mono text-[11px]">
            BILLING_BANK_ACCOUNT
          </code>{" "}
          in your server environment.
        </Alert>
      )}

      {/* ── Pending payment alert ── */}
      {m.pendingPaymentReviews > 0 && (
        <Alert
          tone="warning"
          title={`${m.pendingPaymentReviews} payment${m.pendingPaymentReviews === 1 ? "" : "s"} waiting for review`}
          action={
            <Link href="/admin/payments" className="text-sm font-semibold underline">
              Review
            </Link>
          }
        >
          {m.oldestPendingAt
            ? `Oldest submitted ${formatDateTime(m.oldestPendingAt)}.`
            : null}
        </Alert>
      )}

      {/* ── Stat grid ── */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Registered businesses"
          value={m.registeredBusinesses}
          sub={`${m.suspendedBusinesses} suspended`}
        />
        <StatCard
          label="Registered users"
          value={totalUsers}
        />
        <StatCard
          label="Active subscriptions"
          value={m.activeSubscriptions}
          sub={`${m.inGrace} in grace period`}
          tone="positive"
        />
        <StatCard
          label="Read-only or no plan"
          value={m.readOnlyOrNoSubscription}
          tone={m.readOnlyOrNoSubscription > 0 ? "negative" : "neutral"}
        />
        <StatCard
          label="Pending payment reviews"
          value={m.pendingPaymentReviews}
          tone={m.pendingPaymentReviews > 0 ? "negative" : "neutral"}
          emphasis={m.pendingPaymentReviews > 0}
        />
        <StatCard
          label="Expiring in 7 days"
          value={m.expiringWithin7Days}
          tone={m.expiringWithin7Days > 0 ? "negative" : "neutral"}
        />
        <StatCard
          label="Open support requests"
          value={m.openSupportRequests}
          tone={m.openSupportRequests > 0 ? "negative" : "neutral"}
        />
        <StatCard
          label="Failed syncs (7 days)"
          value={m.failedSyncOperations7d}
          sub="Server-recorded only"
          tone={m.failedSyncOperations7d > 0 ? "negative" : "neutral"}
        />
      </div>

      {/* ── Two-column section: recent businesses + pending payments ── */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Recent registrations */}
        <Card>
          <CardHeader
            title="Recent registrations"
            description="Last 5 businesses to join"
            action={
              <Link
                href="/admin/businesses"
                className="text-xs font-medium text-brand-700 hover:underline"
              >
                All businesses →
              </Link>
            }
          />
          {recentBusinesses.length === 0 ? (
            <p className="px-5 py-5 text-sm text-ink-500">No businesses yet.</p>
          ) : (
            <ul className="divide-y divide-line">
              {recentBusinesses.map((biz) => (
                <li key={biz.id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <div className="min-w-0">
                    <Link
                      href={`/admin/businesses/${biz.id}`}
                      className="truncate text-sm font-medium text-ink-900 hover:text-brand-700 hover:underline"
                    >
                      {biz.name}
                    </Link>
                    <p className="truncate text-xs text-ink-500">
                      {biz.members[0]?.user.email ?? biz.businessType} · {biz.country}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <StatusBadge status={biz.status} />
                    <span className="text-[11px] text-ink-400">
                      {formatDate(biz.createdAt)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* Pending payments */}
        <Card>
          <CardHeader
            title="Pending payment reviews"
            description="Oldest first"
            action={
              <Link
                href="/admin/payments"
                className="text-xs font-medium text-brand-700 hover:underline"
              >
                All payments →
              </Link>
            }
          />
          {pendingPayments.length === 0 ? (
            <p className="px-5 py-5 text-sm text-ink-500">No pending payments.</p>
          ) : (
            <ul className="divide-y divide-line">
              {pendingPayments.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink-900">
                      {p.business.name}
                    </p>
                    <p className="text-xs text-ink-500">
                      {p.plan.displayName} · submitted {formatDate(p.createdAt)}
                    </p>
                  </div>
                  <Link
                    href="/admin/payments"
                    className="shrink-0 text-xs font-medium text-brand-700 hover:underline"
                  >
                    Review
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* ── Support activity summary ── */}
      <Card>
        <CardHeader
          title="Support activity"
          action={
            <Link
              href="/admin/support"
              className="text-xs font-medium text-brand-700 hover:underline"
            >
              All tickets →
            </Link>
          }
        />
        <div className="grid divide-y divide-line sm:grid-cols-2 sm:divide-x sm:divide-y-0">
          <div className="px-5 py-4">
            <p className="text-[13px] text-ink-500">Open tickets</p>
            <p className="mt-1 text-2xl font-semibold text-ink-900">
              {m.openSupportRequests}
            </p>
          </div>
          <div className="px-5 py-4">
            <p className="text-[13px] text-ink-500">Platform sync failures (7d)</p>
            <p className="mt-1 text-2xl font-semibold text-ink-900">
              {m.failedSyncOperations7d}
            </p>
          </div>
        </div>
      </Card>

      {/* ── Plan distribution ── */}
      <Card>
        <CardHeader
          title="Plan distribution"
          description="Businesses currently able to record transactions"
        />
        {m.planDistribution.length === 0 ? (
          <p className="px-5 py-5 text-sm text-ink-500">No paying businesses yet.</p>
        ) : (
          <ul className="divide-y divide-line text-sm">
            {m.planDistribution.map((p) => (
              <li
                key={p.plan}
                className="flex items-center justify-between px-5 py-2.5"
              >
                <span className="text-ink-800">{p.plan}</span>
                <span className="font-semibold tabular-nums text-ink-900">{p.count}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <p className="text-xs text-ink-400">
        Generated {formatDateTime(m.generatedAt)}. Client-side sync failures that never
        reached the server are not counted.
      </p>
    </div>
  );
}
