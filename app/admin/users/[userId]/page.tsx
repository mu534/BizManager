import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { adminPageGuard } from "@server/auth/require-admin-page";
import { prisma } from "@server/db/prisma";
import {
  Card,
  CardHeader,
  PageHeader,
  TableWrap,
  Table,
  Th,
  Td,
} from "@components/ui/primitives";
import { StatusBadge } from "@components/admin/StatusBadge";
import { formatDate, formatDateTime } from "@components/ui/format";
import { UserStatusActions } from "./UserStatusActions";

export const metadata: Metadata = { title: "User detail" };
export const instant = false;

export default async function AdminUserDetailPage({
  params,
}: {
  params: Promise<{ userId: string }>;
}) {
  await adminPageGuard(["SUPER_ADMIN"]);
  const { userId } = await params;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      platformAdmin: true,
      memberships: {
        include: { business: true },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!user) notFound();

  const activePlatformAdmin =
    user.platformAdmin && user.platformAdmin.revokedAt === null
      ? user.platformAdmin
      : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title={user.name}
        breadcrumbs={[
          { label: "Users", href: "/admin/users" },
          { label: user.name },
        ]}
        actions={
          <UserStatusActions
            userId={user.id}
            currentStatus={user.status}
          />
        }
      />

      {/* Account info */}
      <Card>
        <CardHeader title="Account information" />
        <dl className="divide-y divide-line text-sm">
          <div className="grid grid-cols-3 gap-4 px-5 py-3">
            <dt className="font-medium text-ink-500">Name</dt>
            <dd className="col-span-2 text-ink-900">{user.name}</dd>
          </div>
          <div className="grid grid-cols-3 gap-4 px-5 py-3">
            <dt className="font-medium text-ink-500">Email</dt>
            <dd className="col-span-2 text-ink-900">{user.email ?? "—"}</dd>
          </div>
          <div className="grid grid-cols-3 gap-4 px-5 py-3">
            <dt className="font-medium text-ink-500">Phone</dt>
            <dd className="col-span-2 text-ink-900">{user.phone ?? "—"}</dd>
          </div>
          <div className="grid grid-cols-3 gap-4 px-5 py-3">
            <dt className="font-medium text-ink-500">Status</dt>
            <dd className="col-span-2">
              <StatusBadge status={user.status} />
            </dd>
          </div>
          <div className="grid grid-cols-3 gap-4 px-5 py-3">
            <dt className="font-medium text-ink-500">Registered</dt>
            <dd className="col-span-2 text-ink-900">{formatDateTime(user.createdAt)}</dd>
          </div>
          <div className="grid grid-cols-3 gap-4 px-5 py-3">
            <dt className="font-medium text-ink-500">Last updated</dt>
            <dd className="col-span-2 text-ink-900">{formatDateTime(user.updatedAt)}</dd>
          </div>
        </dl>
      </Card>

      {/* Platform admin status */}
      <Card>
        <CardHeader title="Platform admin status" />
        {activePlatformAdmin ? (
          <dl className="divide-y divide-line text-sm">
            <div className="grid grid-cols-3 gap-4 px-5 py-3">
              <dt className="font-medium text-ink-500">Role</dt>
              <dd className="col-span-2 font-medium text-brand-700">
                {activePlatformAdmin.role.replace("_", " ").toLowerCase()}
              </dd>
            </div>
            <div className="grid grid-cols-3 gap-4 px-5 py-3">
              <dt className="font-medium text-ink-500">Granted</dt>
              <dd className="col-span-2 text-ink-900">
                {formatDate(activePlatformAdmin.createdAt)}
              </dd>
            </div>
          </dl>
        ) : (
          <p className="px-5 py-4 text-sm text-ink-500">—</p>
        )}
      </Card>

      {/* Memberships */}
      <Card>
        <CardHeader
          title="Business memberships"
          description={`${user.memberships.length} membership${user.memberships.length === 1 ? "" : "s"}`}
        />
        {user.memberships.length === 0 ? (
          <p className="px-5 py-4 text-sm text-ink-500">No business memberships.</p>
        ) : (
          <TableWrap>
            <Table>
              <thead>
                <tr>
                  <Th>Business</Th>
                  <Th>Role</Th>
                  <Th>Member status</Th>
                  <Th>Joined</Th>
                </tr>
              </thead>
              <tbody>
                {user.memberships.map((m) => (
                  <tr key={m.id} className="hover:bg-ink-50">
                    <Td>
                      <Link
                        href={`/admin/businesses/${m.business.id}`}
                        className="font-medium text-ink-900 hover:text-brand-700 hover:underline"
                      >
                        {m.business.name}
                      </Link>
                      <p className="text-xs text-ink-500">{m.business.businessType}</p>
                    </Td>
                    <Td className="text-ink-700">
                      {m.role.charAt(0) + m.role.slice(1).toLowerCase()}
                    </Td>
                    <Td>
                      <StatusBadge status={m.status} />
                    </Td>
                    <Td className="text-ink-500">{formatDate(m.createdAt)}</Td>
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
