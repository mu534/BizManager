import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { adminPageGuard } from "@server/auth/require-admin-page";
import { prisma } from "@server/db/prisma";
import {
  Badge,
  Card,
  CardHeader,
  PageHeader,
  TableWrap,
  Table,
  Th,
  Td,
} from "@components/ui/primitives";
import { StatusBadge } from "@components/admin/StatusBadge";
import { formatDate, formatDateTime, formatMoney } from "@components/ui/format";
import { BusinessStatusActions } from "./BusinessStatusActions";

export const metadata: Metadata = { title: "Business detail" };
export const instant = false;

export default async function AdminBusinessDetailPage({
  params,
}: {
  params: Promise<{ businessId: string }>;
}) {
  await adminPageGuard(["SUPER_ADMIN"]);
  const { businessId } = await params;

  const business = await prisma.business.findUnique({
    where: { id: businessId },
    include: {
      members: {
        include: {
          user: { select: { id: true, name: true, email: true } },
        },
        orderBy: { createdAt: "asc" },
      },
      branches: {
        where: { status: { not: "DELETED" } },
        orderBy: { isDefault: "desc" },
      },
      subscription: {
        include: { plan: true },
      },
      subscriptionPayments: {
        orderBy: { createdAt: "desc" },
        take: 5,
        include: {
          plan: true,
          submittedBy: { select: { name: true } },
        },
      },
      supportTickets: {
        where: { status: { in: ["OPEN", "IN_PROGRESS"] } },
        take: 5,
        orderBy: { updatedAt: "desc" },
      },
    },
  });

  if (!business) notFound();

  return (
    <div className="space-y-6">
      <PageHeader
        title={business.name}
        breadcrumbs={[
          { label: "Businesses", href: "/admin/businesses" },
          { label: business.name },
        ]}
        actions={
          <BusinessStatusActions
            businessId={business.id}
            currentStatus={business.status}
          />
        }
      />

      {/* Business info */}
      <Card>
        <CardHeader title="Business information" />
        <dl className="divide-y divide-line text-sm">
          <div className="grid grid-cols-3 gap-4 px-5 py-3">
            <dt className="font-medium text-ink-500">Name</dt>
            <dd className="col-span-2 text-ink-900">{business.name}</dd>
          </div>
          <div className="grid grid-cols-3 gap-4 px-5 py-3">
            <dt className="font-medium text-ink-500">Type</dt>
            <dd className="col-span-2 text-ink-900">{business.businessType}</dd>
          </div>
          <div className="grid grid-cols-3 gap-4 px-5 py-3">
            <dt className="font-medium text-ink-500">Country</dt>
            <dd className="col-span-2 text-ink-900">{business.country}</dd>
          </div>
          <div className="grid grid-cols-3 gap-4 px-5 py-3">
            <dt className="font-medium text-ink-500">Currency</dt>
            <dd className="col-span-2 text-ink-900">{business.currency}</dd>
          </div>
          <div className="grid grid-cols-3 gap-4 px-5 py-3">
            <dt className="font-medium text-ink-500">Status</dt>
            <dd className="col-span-2">
              <StatusBadge status={business.status} />
            </dd>
          </div>
          <div className="grid grid-cols-3 gap-4 px-5 py-3">
            <dt className="font-medium text-ink-500">Registered</dt>
            <dd className="col-span-2 text-ink-900">{formatDateTime(business.createdAt)}</dd>
          </div>
        </dl>
      </Card>

      {/* Members */}
      <Card>
        <CardHeader
          title="Members"
          description={`${business.members.length} member${business.members.length === 1 ? "" : "s"}`}
        />
        {business.members.length === 0 ? (
          <p className="px-5 py-4 text-sm text-ink-500">No members.</p>
        ) : (
          <TableWrap>
            <Table>
              <thead>
                <tr>
                  <Th>Name</Th>
                  <Th>Email</Th>
                  <Th>Role</Th>
                  <Th>Member status</Th>
                </tr>
              </thead>
              <tbody>
                {business.members.map((m) => (
                  <tr key={m.id} className="hover:bg-ink-50">
                    <Td>
                      <Link
                        href={`/admin/users/${m.user.id}`}
                        className="font-medium text-ink-900 hover:text-brand-700 hover:underline"
                      >
                        {m.user.name}
                      </Link>
                    </Td>
                    <Td className="text-ink-600">{m.user.email ?? "—"}</Td>
                    <Td className="text-ink-700">
                      {m.role.charAt(0) + m.role.slice(1).toLowerCase()}
                    </Td>
                    <Td>
                      <StatusBadge status={m.status} />
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </TableWrap>
        )}
      </Card>

      {/* Branches */}
      <Card>
        <CardHeader
          title="Branches"
          description={`${business.branches.length} active branch${business.branches.length === 1 ? "" : "es"}`}
        />
        {business.branches.length === 0 ? (
          <p className="px-5 py-4 text-sm text-ink-500">No active branches.</p>
        ) : (
          <TableWrap>
            <Table>
              <thead>
                <tr>
                  <Th>Name</Th>
                  <Th>Status</Th>
                  <Th>Default</Th>
                </tr>
              </thead>
              <tbody>
                {business.branches.map((b) => (
                  <tr key={b.id} className="hover:bg-ink-50">
                    <Td className="font-medium text-ink-900">{b.name}</Td>
                    <Td>
                      <StatusBadge status={b.status} />
                    </Td>
                    <Td>
                      {b.isDefault ? (
                        <Badge tone="brand">Default</Badge>
                      ) : (
                        <span className="text-ink-400">—</span>
                      )}
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </TableWrap>
        )}
      </Card>

      {/* Subscription */}
      <Card>
        <CardHeader title="Subscription" />
        {business.subscription ? (
          <dl className="divide-y divide-line text-sm">
            <div className="grid grid-cols-3 gap-4 px-5 py-3">
              <dt className="font-medium text-ink-500">Plan</dt>
              <dd className="col-span-2 text-ink-900">
                {business.subscription.plan.displayName}
              </dd>
            </div>
            <div className="grid grid-cols-3 gap-4 px-5 py-3">
              <dt className="font-medium text-ink-500">Status</dt>
              <dd className="col-span-2">
                <StatusBadge status={business.subscription.status} />
              </dd>
            </div>
            <div className="grid grid-cols-3 gap-4 px-5 py-3">
              <dt className="font-medium text-ink-500">Billing period</dt>
              <dd className="col-span-2 text-ink-900">
                {business.subscription.billingPeriod
                  ? business.subscription.billingPeriod.charAt(0) +
                    business.subscription.billingPeriod.slice(1).toLowerCase()
                  : "—"}
              </dd>
            </div>
            <div className="grid grid-cols-3 gap-4 px-5 py-3">
              <dt className="font-medium text-ink-500">Period start</dt>
              <dd className="col-span-2 text-ink-900">
                {formatDate(business.subscription.currentPeriodStart)}
              </dd>
            </div>
            <div className="grid grid-cols-3 gap-4 px-5 py-3">
              <dt className="font-medium text-ink-500">Period end</dt>
              <dd className="col-span-2 text-ink-900">
                {formatDate(business.subscription.currentPeriodEnd)}
              </dd>
            </div>
          </dl>
        ) : (
          <p className="px-5 py-4 text-sm text-ink-500">—</p>
        )}
      </Card>

      {/* Last 5 payments */}
      <Card>
        <CardHeader title="Recent payments" description="Last 5 subscription payments" />
        {business.subscriptionPayments.length === 0 ? (
          <p className="px-5 py-4 text-sm text-ink-500">No payments recorded.</p>
        ) : (
          <TableWrap>
            <Table>
              <thead>
                <tr>
                  <Th>Plan</Th>
                  <Th>Period</Th>
                  <Th align="right">Amount</Th>
                  <Th>Status</Th>
                  <Th>Submitted by</Th>
                  <Th>Submitted</Th>
                </tr>
              </thead>
              <tbody>
                {business.subscriptionPayments.map((p) => (
                  <tr key={p.id} className="hover:bg-ink-50">
                    <Td className="text-ink-900">{p.plan.displayName}</Td>
                    <Td className="text-ink-600">
                      {p.billingPeriod.charAt(0) +
                        p.billingPeriod.slice(1).toLowerCase()}
                    </Td>
                    <Td align="right" className="text-ink-900">
                      {formatMoney(p.amountMinor, p.currency)}
                    </Td>
                    <Td>
                      <StatusBadge status={p.status} />
                    </Td>
                    <Td className="text-ink-600">{p.submittedBy.name}</Td>
                    <Td className="text-ink-500">{formatDate(p.createdAt)}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </TableWrap>
        )}
      </Card>

      {/* Open support tickets */}
      <Card>
        <CardHeader
          title="Open support tickets"
          description="Open and in-progress tickets"
          action={
            <Link
              href="/admin/support"
              className="text-xs font-medium text-brand-700 hover:underline"
            >
              All tickets →
            </Link>
          }
        />
        {business.supportTickets.length === 0 ? (
          <p className="px-5 py-4 text-sm text-ink-500">No open tickets.</p>
        ) : (
          <TableWrap>
            <Table>
              <thead>
                <tr>
                  <Th>Subject</Th>
                  <Th>Status</Th>
                  <Th>Last updated</Th>
                </tr>
              </thead>
              <tbody>
                {business.supportTickets.map((t) => (
                  <tr key={t.id} className="hover:bg-ink-50">
                    <Td>
                      <Link
                        href={`/admin/support/${t.id}`}
                        className="font-medium text-ink-900 hover:text-brand-700 hover:underline"
                      >
                        {t.subject}
                      </Link>
                    </Td>
                    <Td>
                      <StatusBadge status={t.status} />
                    </Td>
                    <Td className="text-ink-500">{formatDateTime(t.updatedAt)}</Td>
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
