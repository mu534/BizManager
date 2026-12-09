import type { Metadata } from "next";
import Link from "next/link";
import { adminPageGuard } from "@server/auth/require-admin-page";
import { prisma } from "@server/db/prisma";
import { decideAccess } from "@shared/subscription-access";
import {
  Card,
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
import { formatDate } from "@components/ui/format";
import type { SubscriptionStatus } from "@prisma/client";

export const metadata: Metadata = { title: "Subscriptions" };
export const instant = false;

const PAGE_SIZE = 20;

export default async function AdminSubscriptionsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  await adminPageGuard(["SUPER_ADMIN", "FINANCE"]);
  const sp = await searchParams;

  const q = sp.q?.trim() ?? "";
  const status = (sp.status as SubscriptionStatus | "") || "";
  const page = Math.max(1, parseInt(sp.page ?? "1", 10));

  const where = {
    ...(q
      ? { business: { name: { contains: q, mode: "insensitive" as const } } }
      : {}),
    ...(status ? { status: status as SubscriptionStatus } : {}),
  };

  const [total, subs] = await Promise.all([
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
        business: { select: { id: true, name: true, status: true } },
        plan: { select: { name: true, displayName: true } },
      },
    }),
  ]);

  const now = new Date();

  function hrefFor(p: number) {
    const params = new URLSearchParams(sp);
    params.set("page", String(p));
    return `/admin/subscriptions?${params.toString()}`;
  }
  const pages = Math.ceil(total / PAGE_SIZE);
  const prevHref = page > 1 ? hrefFor(page - 1) : undefined;
  const nextHref = page < pages ? hrefFor(page + 1) : undefined;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Subscriptions"
        description={`${total.toLocaleString()} subscription${total === 1 ? "" : "s"}`}
      />

      <FilterBar
        searchKey="q"
        searchPlaceholder="Search business name…"
        selects={[
          {
            key: "status",
            label: "Status",
            options: [
              { value: "TRIAL", label: "Trial" },
              { value: "ACTIVE", label: "Active" },
              { value: "PAST_DUE", label: "Past due" },
              { value: "CANCELLED", label: "Cancelled" },
              { value: "EXPIRED", label: "Expired" },
            ],
          },
        ]}
      />

      <Card>
        <TableWrap>
          <Table>
            <thead>
              <tr>
                <Th>Business</Th>
                <Th>Plan</Th>
                <Th>Status</Th>
                <Th>Access</Th>
                <Th>Billing</Th>
                <Th>Period start</Th>
                <Th>Period end</Th>
              </tr>
            </thead>
            <tbody>
              {subs.length === 0 ? (
                <tr>
                  <Td colSpan={7}>
                    <AdminEmptyState title="No subscriptions found" description="Try adjusting your filters." />
                  </Td>
                </tr>
              ) : (
                subs.map((s) => {
                  const access = decideAccess(s, s.business.status !== "ACTIVE", now);
                  return (
                    <tr key={s.id} className="hover:bg-ink-50">
                      <Td>
                        <Link
                          href={`/admin/businesses/${s.business.id}`}
                          className="font-medium text-ink-900 hover:text-brand-700 hover:underline"
                        >
                          {s.business.name}
                        </Link>
                      </Td>
                      <Td>{s.plan.displayName}</Td>
                      <Td><StatusBadge status={s.status} /></Td>
                      <Td>
                        <Badge
                          tone={
                            access.state === "ACTIVE"
                              ? "success"
                              : access.state === "GRACE"
                              ? "warning"
                              : "danger"
                          }
                        >
                          {access.state.replace("_", " ").toLowerCase()}
                        </Badge>
                      </Td>
                      <Td className="capitalize">{s.billingPeriod?.toLowerCase() ?? "—"}</Td>
                      <Td className="text-ink-500">{formatDate(s.currentPeriodStart)}</Td>
                      <Td className={access.state !== "ACTIVE" ? "text-danger-700 font-medium" : "text-ink-500"}>
                        {formatDate(s.currentPeriodEnd)}
                      </Td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </Table>
        </TableWrap>
        <Pagination page={page} pageSize={PAGE_SIZE} total={total} prevHref={prevHref} nextHref={nextHref} />
      </Card>
    </div>
  );
}
