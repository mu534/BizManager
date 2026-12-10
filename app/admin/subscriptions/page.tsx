import type { ReactNode } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { adminPageGuard } from "@server/auth/require-admin-page";
import { prisma } from "@server/db/prisma";
import { decideAccess, graceEnd, GRACE_PERIOD_DAYS } from "@shared/subscription-access";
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
import { FilterBar } from "@components/admin/FilterBar";
import { StatusBadge } from "@components/admin/StatusBadge";
import { formatDate } from "@components/ui/format";
import {
  IconCheck,
  IconAlert,
  IconUsers,
  IconWallet,
  IconInfo,
} from "@components/ui/icons";
import type { SubscriptionStatus, BillingPeriod } from "@prisma/client";
import type { AccessState } from "@shared/subscription-access";

export const metadata: Metadata = { title: "Subscriptions" };
export const instant = false;

const PAGE_SIZE = 25;

// Days-until threshold that marks a subscription as "expiring soon"
const EXPIRING_SOON_DAYS = 14;
const DAY_MS = 24 * 60 * 60 * 1000;

function daysUntil(date: Date, now: Date): number {
  return Math.ceil((date.getTime() - now.getTime()) / DAY_MS);
}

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

export default async function AdminSubscriptionsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  await adminPageGuard(["SUPER_ADMIN", "FINANCE", "SUPPORT"]);
  const sp = await searchParams;

  const q = sp.q?.trim() ?? "";
  const statusFilter = (sp.status as SubscriptionStatus | "") || "";
  const billingFilter = (sp.billing as BillingPeriod | "") || "";
  const accessFilter = (sp.access as AccessState | "") || "";
  const planFilter = sp.plan?.trim() ?? "";
  const expiringFilter = sp.expiring === "1";
  const page = Math.max(1, parseInt(sp.page ?? "1", 10));
  const now = new Date();

  // ── Filters ────────────────────────────────────────────
  const where = {
    ...(q ? { business: { name: { contains: q, mode: "insensitive" as const } } } : {}),
    ...(statusFilter ? { status: statusFilter as SubscriptionStatus } : {}),
    ...(billingFilter ? { billingPeriod: billingFilter as BillingPeriod } : {}),
    ...(planFilter ? { plan: { name: planFilter } } : {}),
    // Expiring soon: period ends within EXPIRING_SOON_DAYS days (from now)
    ...(expiringFilter
      ? {
          currentPeriodEnd: {
            gte: now,
            lte: new Date(now.getTime() + EXPIRING_SOON_DAYS * DAY_MS),
          },
        }
      : {}),
  };

  // ── Summary counts (always unfiltered) ─────────────────
  const [
    totalSubs,
    activeSubs,
    trialSubs,
    pastDueSubs,
    cancelledSubs,
    expiredSubs,
  ] = await Promise.all([
    prisma.subscription.count(),
    prisma.subscription.count({ where: { status: "ACTIVE" } }),
    prisma.subscription.count({ where: { status: "TRIAL" } }),
    prisma.subscription.count({ where: { status: "PAST_DUE" } }),
    prisma.subscription.count({ where: { status: "CANCELLED" } }),
    prisma.subscription.count({ where: { status: "EXPIRED" } }),
  ]);

  // Expiring soon: active/trial subscriptions whose period ends within threshold
  const expiringSoonCount = await prisma.subscription.count({
    where: {
      status: { in: ["ACTIVE", "TRIAL"] },
      currentPeriodEnd: {
        gte: now,
        lte: new Date(now.getTime() + EXPIRING_SOON_DAYS * DAY_MS),
      },
    },
  });

  // ── Paginated list ────────────────────────────────────
  const [total, rawSubs] = await Promise.all([
    prisma.subscription.count({ where }),
    prisma.subscription.findMany({
      where,
      orderBy: { currentPeriodEnd: "asc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        status: true,
        billingPeriod: true,
        currentPeriodStart: true,
        currentPeriodEnd: true,
        trialEndsAt: true,
        cancelledAt: true,
        createdAt: true,
        business: {
          select: {
            id: true,
            name: true,
            status: true,
          },
        },
        plan: { select: { name: true, displayName: true } },
      },
    }),
  ]);

  // Annotate each subscription with its access decision
  const subs = rawSubs.map((s) => {
    const access = decideAccess(s, s.business.status !== "ACTIVE", now);
    const days = daysUntil(s.currentPeriodEnd, now);
    const isExpiringSoon =
      (s.status === "ACTIVE" || s.status === "TRIAL") &&
      days >= 0 &&
      days <= EXPIRING_SOON_DAYS;
    const graceEndsAt = graceEnd(s.currentPeriodEnd);
    return { ...s, access, isExpiringSoon, graceEndsAt };
  });

  // Apply client-side access filter (can't do this in the DB query since access
  // is computed from multiple fields + business status)
  const filteredSubs = accessFilter
    ? subs.filter((s) => s.access.state === accessFilter)
    : subs;

  function hrefFor(p: number) {
    const params = new URLSearchParams(sp);
    params.set("page", String(p));
    return `/admin/subscriptions?${params.toString()}`;
  }
  const pages = Math.ceil(total / PAGE_SIZE);
  const prevHref = page > 1 ? hrefFor(page - 1) : undefined;
  const nextHref = page < pages ? hrefFor(page + 1) : undefined;

  const hasFilters = !!(q || statusFilter || billingFilter || accessFilter || planFilter || expiringFilter);
  const clearHref = "/admin/subscriptions";

  return (
    <div className="space-y-6">
      {/* ── Page header ───────────────────────────────────── */}
      <PageHeader
        title="Subscriptions"
        description="Subscription lifecycle and access status across all businesses"
        actions={
          <span className="text-[13px] font-medium text-ink-500">
            {totalSubs.toLocaleString()} total
          </span>
        }
      />

      {/* ── Summary metrics ───────────────────────────────── */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <MetricTile
          label="Active"
          value={activeSubs}
          icon={<IconCheck size={15} />}
          iconBg="bg-success-50 text-success-600"
          href="/admin/subscriptions?status=ACTIVE"
        />
        <MetricTile
          label="Trial"
          value={trialSubs}
          icon={<IconInfo size={15} />}
          iconBg="bg-brand-50 text-brand-700"
          href="/admin/subscriptions?status=TRIAL"
        />
        <MetricTile
          label="Past due"
          value={pastDueSubs}
          icon={<IconAlert size={15} />}
          iconBg="bg-warning-50 text-warning-600"
          href="/admin/subscriptions?status=PAST_DUE"
        />
        <MetricTile
          label="Cancelled"
          value={cancelledSubs}
          icon={<IconUsers size={15} />}
          iconBg="bg-ink-100 text-ink-500"
          href="/admin/subscriptions?status=CANCELLED"
        />
        <MetricTile
          label="Expired"
          value={expiredSubs}
          icon={<IconWallet size={15} />}
          iconBg="bg-danger-50 text-danger-600"
          href="/admin/subscriptions?status=EXPIRED"
        />
        <MetricTile
          label={`Expiring ≤${EXPIRING_SOON_DAYS}d`}
          value={expiringSoonCount}
          icon={<IconAlert size={15} />}
          iconBg="bg-warning-50 text-warning-700"
          href="/admin/subscriptions?expiring=1"
          highlight={expiringSoonCount > 0}
        />
      </div>

      {/* ── Filter toolbar ────────────────────────────────── */}
      <div className="rounded-xl border border-line bg-surface px-4 py-3 shadow-card">
        <div className="flex flex-wrap items-center gap-2">
          <FilterBar
            searchKey="q"
            searchPlaceholder="Business name…"
            selects={[
              {
                key: "status",
                label: "Sub status",
                options: [
                  { value: "TRIAL", label: "Trial" },
                  { value: "ACTIVE", label: "Active" },
                  { value: "PAST_DUE", label: "Past due" },
                  { value: "CANCELLED", label: "Cancelled" },
                  { value: "EXPIRED", label: "Expired" },
                ],
              },
              {
                key: "access",
                label: "Access",
                options: [
                  { value: "ACTIVE", label: "Active" },
                  { value: "GRACE", label: "Grace period" },
                  { value: "READ_ONLY", label: "Read-only" },
                  { value: "NONE", label: "No access" },
                  { value: "CANCELLED", label: "Cancelled" },
                  { value: "SUSPENDED", label: "Suspended" },
                ],
              },
              {
                key: "billing",
                label: "Billing",
                options: [
                  { value: "MONTHLY", label: "Monthly" },
                  { value: "YEARLY", label: "Yearly" },
                ],
              },
            ]}
          />
          {/* Plan filter */}
          <form method="get" className="flex items-center gap-1.5">
            {q && <input type="hidden" name="q" value={q} />}
            {statusFilter && <input type="hidden" name="status" value={statusFilter} />}
            {billingFilter && <input type="hidden" name="billing" value={billingFilter} />}
            {accessFilter && <input type="hidden" name="access" value={accessFilter} />}
            {expiringFilter && <input type="hidden" name="expiring" value="1" />}
            <input
              type="text"
              name="plan"
              defaultValue={planFilter}
              placeholder="Plan name…"
              className="h-9 w-36 min-w-0 rounded-control border border-line-strong bg-surface px-2.5 text-[13px] text-ink-900 placeholder:text-ink-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/25"
            />
            <button
              type="submit"
              className="h-9 rounded-control border border-line-strong bg-surface px-2.5 text-[13px] font-medium text-ink-700 hover:bg-ink-50"
            >
              Apply
            </button>
          </form>
          {/* Expiring soon toggle */}
          <Link
            href={
              expiringFilter
                ? clearHref
                : `/admin/subscriptions?expiring=1${q ? `&q=${encodeURIComponent(q)}` : ""}`
            }
            className={`inline-flex h-9 items-center rounded-control border px-2.5 text-[13px] font-medium transition ${
              expiringFilter
                ? "border-warning-400 bg-warning-50 text-warning-700"
                : "border-line-strong bg-surface text-ink-600 hover:bg-ink-50"
            }`}
          >
            Expiring soon
          </Link>
          {hasFilters && (
            <a
              href={clearHref}
              className="inline-flex h-9 items-center rounded-control px-2.5 text-[13px] text-ink-500 hover:bg-ink-50 hover:text-ink-900"
            >
              Clear filters
            </a>
          )}
        </div>
      </div>

      {/* ── Status legend ─────────────────────────────────── */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-xl border border-line bg-ink-50/60 px-4 py-2.5 text-xs text-ink-500">
        <span className="font-medium text-ink-700">Access states:</span>
        <LegendItem tone="success" label="Active — full write access" />
        <LegendItem tone="warning" label={`Grace — ${GRACE_PERIOD_DAYS}-day window after period ends, writes still allowed`} />
        <LegendItem tone="danger" label="Read-only — no new transactions" />
        <LegendItem tone="neutral" label="Cancelled — read-only, no renewal planned" />
        <span className="ml-auto text-[11px] text-ink-400">
          Subscription status and access status are computed separately
        </span>
      </div>

      {/* ── Table ─────────────────────────────────────────── */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <p className="text-[13px] text-ink-500">
            {total === 0
              ? hasFilters
                ? "No subscriptions match the current filters"
                : "No subscriptions yet"
              : `${total.toLocaleString()} subscription${total === 1 ? "" : "s"}${accessFilter ? ` (filtered list; access filter applied client-side)` : ""}`}
          </p>
        </div>

        {filteredSubs.length === 0 ? (
          <div className="flex items-center gap-4 rounded-xl border border-dashed border-line bg-ink-50/50 px-6 py-5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
              <IconUsers size={20} />
            </div>
            <div>
              <p className="text-sm font-semibold text-ink-800">
                {hasFilters ? "No matches" : "No subscriptions yet"}
              </p>
              <p className="text-[13px] text-ink-500">
                {hasFilters
                  ? "Try adjusting your filters to see more results."
                  : "Subscriptions will appear here once businesses are created."}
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
                    <Th>Plan</Th>
                    <Th>Sub status</Th>
                    <Th>Access</Th>
                    <Th>Billing</Th>
                    <Th>Period start</Th>
                    <Th>Period end</Th>
                    <Th>Grace ends</Th>
                    <Th>Notes</Th>
                  </tr>
                </thead>
                <tbody>
                  {filteredSubs.map((s) => {
                    const daysLeft = daysUntil(s.currentPeriodEnd, now);
                    const graceDaysLeft = daysUntil(s.graceEndsAt, now);
                    return (
                      <tr key={s.id} className={s.isExpiringSoon
                          ? "bg-warning-50/60 hover:bg-warning-50"
                          : "hover:bg-ink-50"
                        }>
                        <Td>
                          <Link
                            href={`/admin/businesses/${s.business.id}`}
                            className="font-semibold text-ink-900 hover:text-brand-700 hover:underline"
                          >
                            {s.business.name}
                          </Link>
                          {s.business.status !== "ACTIVE" && (
                            <span className="ml-1.5 text-[11px] font-medium uppercase tracking-wide text-warning-600">
                              {s.business.status.toLowerCase()}
                            </span>
                          )}
                        </Td>
                        <Td>{s.plan.displayName}</Td>
                        <Td>
                          <StatusBadge status={s.status} />
                        </Td>
                        <Td>
                          <Badge tone={ACCESS_TONE[s.access.state]}>
                            {ACCESS_LABEL[s.access.state]}
                          </Badge>
                        </Td>
                        <Td>
                          {s.billingPeriod ? (
                            <span className="capitalize text-ink-600">
                              {s.billingPeriod.toLowerCase()}
                            </span>
                          ) : (
                            <span className="text-ink-400">—</span>
                          )}
                        </Td>
                        <Td className="text-[13px] text-ink-500">
                          {formatDate(s.currentPeriodStart)}
                        </Td>
                        <Td
                          className={
                            s.access.state === "GRACE"
                              ? "font-medium text-warning-700"
                              : s.access.state === "READ_ONLY" || s.access.state === "NONE"
                              ? "font-medium text-danger-700"
                              : "text-ink-500"
                          }
                        >
                          {formatDate(s.currentPeriodEnd)}
                          {s.isExpiringSoon && daysLeft >= 0 && (
                            <span className="ml-1 text-[11px] text-warning-600">
                              ({daysLeft}d)
                            </span>
                          )}
                        </Td>
                        <Td className="text-[13px] text-ink-400">
                          {s.access.state === "GRACE" ? (
                            <span className="font-medium text-warning-600">
                              {formatDate(s.graceEndsAt)} ({graceDaysLeft}d left)
                            </span>
                          ) : (
                            formatDate(s.graceEndsAt)
                          )}
                        </Td>
                        <Td className="text-[13px] text-ink-500">
                          {s.cancelledAt && (
                            <span className="text-ink-400">
                              Cancelled {formatDate(s.cancelledAt)}
                            </span>
                          )}
                          {s.trialEndsAt && s.status === "TRIAL" && (
                            <span className="text-brand-600">
                              Trial ends {formatDate(s.trialEndsAt)}
                            </span>
                          )}
                        </Td>
                      </tr>
                    );
                  })}
                </tbody>
              </Table>
            </TableWrap>
            <Pagination
              page={page}
              pageSize={PAGE_SIZE}
              total={total}
              prevHref={prevHref}
              nextHref={nextHref}
            />
          </Card>
        )}
      </section>
    </div>
  );
}

// ─── Small helpers ────────────────────────────────────────────────────────

function MetricTile({
  label,
  value,
  icon,
  iconBg,
  href,
  highlight = false,
}: {
  label: string;
  value: number;
  icon: ReactNode;
  iconBg: string;
  href: string;
  highlight?: boolean;
}) {
  return (
    <Link
      href={href}
      className={`group rounded-xl border p-3.5 shadow-card transition hover:border-brand-400 hover:shadow-md ${
        highlight
          ? "border-warning-300 bg-warning-50"
          : "border-line bg-surface"
      }`}
    >
      <div
        className={`mb-2 flex h-7 w-7 items-center justify-center rounded-lg ${iconBg}`}
      >
        {icon}
      </div>
      <p className="text-[22px] font-semibold tabular-nums text-ink-900">{value.toLocaleString()}</p>
      <p className="mt-0.5 text-[12px] font-medium text-ink-500 group-hover:text-brand-700">{label}</p>
    </Link>
  );
}

function LegendItem({ tone, label }: { tone: AccessTone; label: string }) {
  const dotColor =
    tone === "success"
      ? "bg-success-500"
      : tone === "warning"
      ? "bg-warning-500"
      : tone === "danger"
      ? "bg-danger-500"
      : "bg-ink-400";
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`h-2 w-2 rounded-full ${dotColor}`} />
      {label}
    </span>
  );
}
