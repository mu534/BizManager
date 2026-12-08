import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { adminPageGuard } from "@server/auth/require-admin-page";
import { prisma } from "@server/db/prisma";
import { decideAccess } from "@shared/subscription-access";
import {
  Card,
  CardHeader,
  PageHeader,
  Badge,
  Alert,
} from "@components/ui/primitives";
import { StatusBadge } from "@components/admin/StatusBadge";
import { formatDate, formatDateTime } from "@components/ui/format";
import { BusinessStatusActions } from "./BusinessStatusActions";

export const metadata: Metadata = { title: "Business profile" };
export const instant = false;

export default async function AdminBusinessDetailPage({
  params,
}: {
  params: Promise<{ businessId: string }>;
}) {
  const admin = await adminPageGuard(["SUPER_ADMIN"]);
  const { businessId } = await params;

  const biz = await prisma.business.findUnique({
    where: { id: businessId },
    select: {
      id: true,
      name: true,
      businessType: true,
      country: true,
      currency: true,
      phone: true,
      email: true,
      address: true,
      status: true,
      createdAt: true,
      updatedAt: true,
      subscription: {
        select: {
          status: true,
          billingPeriod: true,
          currentPeriodStart: true,
          currentPeriodEnd: true,
          trialEndsAt: true,
          cancelledAt: true,
          plan: { select: { name: true, displayName: true } },
        },
      },
      members: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          role: true,
          status: true,
          user: { select: { id: true, name: true, email: true, status: true } },
        },
      },
      branches: {
        where: { status: { not: "DELETED" } },
        select: { id: true, name: true, status: true, isDefault: true },
      },
      _count: {
        select: { members: true, branches: true },
      },
    },
  });

  if (!biz) notFound();

  const now = new Date();
  const access = decideAccess(biz.subscription, biz.status !== "ACTIVE", now);

  const owner = biz.members.find((m) => m.role === "OWNER");

  const recentAudit = await prisma.platformAuditLog.findMany({
    where: { businessId },
    orderBy: { createdAt: "desc" },
    take: 10,
    select: { id: true, action: true, actorUserId: true, createdAt: true, metadata: true },
  });

  return (
    <div className="space-y-5">
      <PageHeader
        title={biz.name}
        description={`${biz.businessType} · ${biz.country}`}
        breadcrumbs={[
          { label: "Businesses", href: "/admin/businesses" },
          { label: biz.name },
        ]}
        actions={
          admin.role === "SUPER_ADMIN" ? (
            <BusinessStatusActions
              businessId={biz.id}
              currentStatus={biz.status}
            />
          ) : undefined
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Business overview */}
        <Card className="p-4 space-y-3">
          <p className="text-[13px] font-semibold text-ink-500 uppercase tracking-wide">Overview</p>
          <dl className="space-y-2 text-sm">
            <Row label="Status"><StatusBadge status={biz.status} /></Row>
            <Row label="Access">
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
            </Row>
            <Row label="Currency">{biz.currency}</Row>
            <Row label="Phone">{biz.phone ?? "—"}</Row>
            <Row label="Email">{biz.email ?? "—"}</Row>
            <Row label="Address">{biz.address ?? "—"}</Row>
            <Row label="Registered">{formatDate(biz.createdAt)}</Row>
          </dl>
        </Card>

        {/* Subscription */}
        <Card className="p-4 space-y-3">
          <p className="text-[13px] font-semibold text-ink-500 uppercase tracking-wide">Subscription</p>
          {biz.subscription ? (
            <dl className="space-y-2 text-sm">
              <Row label="Plan">{biz.subscription.plan.displayName}</Row>
              <Row label="Sub status"><StatusBadge status={biz.subscription.status} /></Row>
              {biz.subscription.billingPeriod && (
                <Row label="Billing">{biz.subscription.billingPeriod.toLowerCase()}</Row>
              )}
              <Row label="Period start">{formatDate(biz.subscription.currentPeriodStart)}</Row>
              <Row label="Period end">{formatDate(biz.subscription.currentPeriodEnd)}</Row>
              {biz.subscription.trialEndsAt && (
                <Row label="Trial ends">{formatDate(biz.subscription.trialEndsAt)}</Row>
              )}
              {biz.subscription.cancelledAt && (
                <Row label="Cancelled">{formatDate(biz.subscription.cancelledAt)}</Row>
              )}
            </dl>
          ) : (
            <p className="text-sm text-ink-500">No subscription.</p>
          )}
          <Link
            href={`/admin/payments?business=${encodeURIComponent(biz.name)}`}
            className="text-xs font-medium text-brand-700 hover:underline"
          >
            View payment history →
          </Link>
        </Card>

        {/* Branches */}
        <Card className="p-4 space-y-3">
          <p className="text-[13px] font-semibold text-ink-500 uppercase tracking-wide">
            Branches ({biz._count.branches})
          </p>
          {biz.branches.length === 0 ? (
            <p className="text-sm text-ink-500">No branches.</p>
          ) : (
            <ul className="space-y-1.5">
              {biz.branches.map((br) => (
                <li key={br.id} className="flex items-center justify-between gap-2 text-sm">
                  <span className="font-medium text-ink-800">
                    {br.name}
                    {br.isDefault && (
                      <Badge tone="neutral" className="ml-1.5 text-[10px]">default</Badge>
                    )}
                  </span>
                  <StatusBadge status={br.status} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* Members */}
      <Card>
        <CardHeader
          title="Team members"
          description={`${biz._count.members} member${biz._count.members === 1 ? "" : "s"}`}
        />
        <ul className="divide-y divide-line">
          {biz.members.map((m) => (
            <li key={m.id} className="flex items-center justify-between gap-3 px-5 py-3">
              <div className="min-w-0">
                <Link
                  href={`/admin/users/${m.user.id}`}
                  className="text-sm font-medium text-ink-900 hover:text-brand-700 hover:underline"
                >
                  {m.user.name}
                </Link>
                <p className="text-xs text-ink-500">{m.user.email ?? "—"}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Badge tone="neutral" className="capitalize">{m.role.toLowerCase()}</Badge>
                <StatusBadge status={m.status} />
                <StatusBadge status={m.user.status} />
              </div>
            </li>
          ))}
        </ul>
      </Card>

      {/* Recent audit events */}
      {recentAudit.length > 0 && (
        <Card>
          <CardHeader
            title="Recent platform audit events"
            action={
              <Link href="/admin/audit" className="text-xs font-medium text-brand-700 hover:underline">
                Full audit log →
              </Link>
            }
          />
          <ul className="divide-y divide-line text-sm">
            {recentAudit.map((e) => (
              <li key={e.id} className="flex items-center justify-between gap-3 px-5 py-2.5">
                <span className="font-mono text-xs text-ink-700">{e.action}</span>
                <span className="text-xs text-ink-500">{formatDateTime(e.createdAt)}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {biz.status === "SUSPENDED" && (
        <Alert tone="warning" title="Business suspended">
          Members cannot record transactions while this business is suspended.
          {owner && (
            <> Owner: <Link href={`/admin/users/${owner.user.id}`} className="underline">{owner.user.name}</Link>.</>
          )}
        </Alert>
      )}
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-2">
      <dt className="text-ink-500">{label}</dt>
      <dd className="text-right font-medium text-ink-900">{children}</dd>
    </div>
  );
}
