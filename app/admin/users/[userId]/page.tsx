import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { adminPageGuard } from "@server/auth/require-admin-page";
import { prisma } from "@server/db/prisma";
import {
  Card,
  CardHeader,
  PageHeader,
  Badge,
  Alert,
} from "@components/ui/primitives";
import { StatusBadge } from "@components/admin/StatusBadge";
import { formatDate, formatDateTime } from "@components/ui/format";
import { UserStatusActions } from "./UserStatusActions";

export const metadata: Metadata = { title: "User profile" };
export const instant = false;

export default async function AdminUserDetailPage({
  params,
}: {
  params: Promise<{ userId: string }>;
}) {
  const admin = await adminPageGuard(["SUPER_ADMIN"]);
  const { userId } = await params;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      status: true,
      createdAt: true,
      updatedAt: true,
      platformAdmin: { select: { role: true, revokedAt: true } },
      memberships: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          role: true,
          status: true,
          createdAt: true,
          business: {
            select: {
              id: true,
              name: true,
              status: true,
              businessType: true,
            },
          },
        },
      },
    },
  });

  if (!user) notFound();

  const activeAdmin =
    user.platformAdmin && user.platformAdmin.revokedAt === null
      ? user.platformAdmin.role
      : null;

  const recentAudit = await prisma.platformAuditLog.findMany({
    where: { targetId: user.id, targetType: "User" },
    orderBy: { createdAt: "desc" },
    take: 10,
    select: { id: true, action: true, actorUserId: true, createdAt: true },
  });

  return (
    <div className="space-y-5">
      <PageHeader
        title={user.name}
        description={user.email ?? "No email"}
        breadcrumbs={[
          { label: "Users", href: "/admin/users" },
          { label: user.name },
        ]}
        actions={
          admin.role === "SUPER_ADMIN" ? (
            <UserStatusActions
              userId={user.id}
              currentStatus={user.status}
              adminUserId={admin.userId}
            />
          ) : undefined
        }
      />

      {/* Account info */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-4 space-y-3">
          <p className="text-[13px] font-semibold text-ink-500 uppercase tracking-wide">Account</p>
          <dl className="space-y-2 text-sm">
            <Row label="Status"><StatusBadge status={user.status} /></Row>
            <Row label="Email">{user.email ?? "—"}</Row>
            <Row label="Phone">{user.phone ?? "—"}</Row>
            <Row label="Joined">{formatDate(user.createdAt)}</Row>
            <Row label="Last updated">{formatDate(user.updatedAt)}</Row>
            {activeAdmin && (
              <Row label="Platform role">
                <Badge tone="brand">
                  {activeAdmin.replace("_", " ").toLowerCase()}
                </Badge>
              </Row>
            )}
          </dl>
        </Card>

        {/* Memberships */}
        <Card className="lg:col-span-2">
          <CardHeader
            title="Business memberships"
            description={`${user.memberships.length} business${user.memberships.length === 1 ? "" : "es"}`}
          />
          {user.memberships.length === 0 ? (
            <p className="px-5 py-5 text-sm text-ink-500">Not a member of any business.</p>
          ) : (
            <ul className="divide-y divide-line">
              {user.memberships.map((m) => (
                <li key={m.id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <div className="min-w-0">
                    <Link
                      href={`/admin/businesses/${m.business.id}`}
                      className="truncate text-sm font-medium text-ink-900 hover:text-brand-700 hover:underline"
                    >
                      {m.business.name}
                    </Link>
                    <p className="text-xs text-ink-500">{m.business.businessType}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Badge tone="neutral" className="capitalize">
                      {m.role.toLowerCase()}
                    </Badge>
                    <StatusBadge status={m.status} />
                    <StatusBadge status={m.business.status} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* Recent audit events for this user */}
      {recentAudit.length > 0 && (
        <Card>
          <CardHeader
            title="Platform audit events"
            description="Last 10 events targeting this user record"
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

      {user.status === "SUSPENDED" && (
        <Alert tone="warning" title="Account suspended">
          This user cannot sign in or access any business features while suspended.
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
