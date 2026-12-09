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
import { UserRole, type BusinessStatus, type SubscriptionStatus } from "@prisma/client";

export const metadata: Metadata = { title: "Businesses" };
export const instant = false;

const PAGE_SIZE = 50;

const ACCESS_LABEL: Record<string, string> = {
  ACTIVE: "Active",
  GRACE: "Grace period",
  READ_ONLY: "Read-only",
  NO_SUB: "No subscription",
};

const ACCESS_TONE: Record<string, "success" | "warning" | "danger" | "neutral"> = {
  ACTIVE: "success",
  GRACE: "warning",
  READ_ONLY: "danger",
  NO_SUB: "neutral",
};

export default async function AdminBusinessesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  await adminPageGuard(["SUPER_ADMIN"]);
  const sp = await searchParams;

  const q = sp.q?.trim() ?? "";
  const status = (sp.status as BusinessStatus | "") || "";
  const subStatus = (sp.sub as SubscriptionStatus | "") || "";
  const page = Math.max(1, parseInt(sp.page ?? "1", 10));

  const where = {
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" as const } },
            {
              members: {
                some: {
                  role: UserRole.OWNER,
                  user: { email: { contains: q, mode: "insensitive" as const } },
                },
              },
            },
          ],
        }
      : {}),
    ...(status ? { status: status as BusinessStatus } : {}),
    ...(subStatus ? { subscription: { status: subStatus as SubscriptionStatus } } : {}),
  };

  const [total, businesses] = await Promise.all([
    prisma.business.count({ where }),
    prisma.business.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        name: true,
        businessType: true,
        country: true,
        status: true,
        createdAt: true,
        subscription: {
          select: {
            status: true,
            currentPeriodEnd: true,
            trialEndsAt: true,
            plan: { select: { name: true, displayName: true } },
          },
        },
        members: {
          where: { role: UserRole.OWNER },
          take: 1,
          select: { user: { select: { email: true } } },
        },
        _count: { select: { members: true, branches: true } },
      },
    }),
  ]);

  const now = new Date();

  function hrefFor(p: number) {
    const params = new URLSearchParams(sp);
    params.set("page", String(p));
    return `/admin/businesses?${params.toString()}`;
  }
  const pages = Math.ceil(total / PAGE_SIZE);
  const prevHref = page > 1 ? hrefFor(page - 1) : undefined;
  const nextHref = page < pages ? hrefFor(page + 1) : undefined;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Businesses"
        description={`${total.toLocaleString()} registered business${total === 1 ? "" : "es"}`}
      />

      <FilterBar
        searchKey="q"
        searchPlaceholder="Search name or owner email…"
        selects={[
          {
            key: "status",
            label: "Business status",
            options: [
              { value: "ACTIVE", label: "Active" },
              { value: "SUSPENDED", label: "Suspended" },
              { value: "DELETED", label: "Deleted" },
            ],
          },
          {
            key: "sub",
            label: "Subscription",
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
                <Th>Owner email</Th>
                <Th>Country</Th>
                <Th>Status</Th>
                <Th>Plan</Th>
                <Th>Access</Th>
                <Th>Registered</Th>
              </tr>
            </thead>
            <tbody>
              {businesses.length === 0 ? (
                <tr>
                  <Td colSpan={7}>
                    <AdminEmptyState title="No businesses found" description="Try adjusting your search or filters." />
                  </Td>
                </tr>
              ) : (
                businesses.map((biz) => {
                  const access = decideAccess(biz.subscription, biz.status !== "ACTIVE", now);
                  const accessLabel = ACCESS_LABEL[access.state] ?? access.state;
                  const accessTone = ACCESS_TONE[access.state] ?? "neutral";
                  return (
                    <tr key={biz.id} className="hover:bg-ink-50">
                      <Td>
                        <Link
                          href={`/admin/businesses/${biz.id}`}
                          className="font-medium text-ink-900 hover:text-brand-700 hover:underline"
                        >
                          {biz.name}
                        </Link>
                        <p className="text-xs text-ink-500">{biz.businessType}</p>
                      </Td>
                      <Td className="text-ink-600">{biz.members[0]?.user.email ?? "—"}</Td>
                      <Td className="text-ink-600">{biz.country}</Td>
                      <Td><StatusBadge status={biz.status} /></Td>
                      <Td>{biz.subscription?.plan.displayName ?? <span className="text-ink-400">—</span>}</Td>
                      <Td>
                        <Badge tone={accessTone}>{accessLabel}</Badge>
                      </Td>
                      <Td className="text-ink-500">{formatDate(biz.createdAt)}</Td>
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
