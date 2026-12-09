import type { Metadata } from "next";
import Link from "next/link";
import { adminPageGuard } from "@server/auth/require-admin-page";
import { prisma } from "@server/db/prisma";
import {
  Card,
  PageHeader,
  TableWrap,
  Table,
  Th,
  Td,
  Pagination,
} from "@components/ui/primitives";
import { FilterBar } from "@components/admin/FilterBar";
import { StatusBadge } from "@components/admin/StatusBadge";
import { AdminEmptyState } from "@components/admin/AdminEmptyState";
import { formatDate } from "@components/ui/format";
import type { UserStatus } from "@prisma/client";

export const metadata: Metadata = { title: "Users" };
export const instant = false;

const PAGE_SIZE = 50;

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  await adminPageGuard(["SUPER_ADMIN"]);
  const sp = await searchParams;

  const q = sp.q?.trim() ?? "";
  const status = (sp.status as UserStatus | "") || "";
  const page = Math.max(1, parseInt(sp.page ?? "1", 10));

  const where = {
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" as const } },
            { email: { contains: q, mode: "insensitive" as const } },
            { phone: { contains: q, mode: "insensitive" as const } },
          ],
        }
      : {}),
    ...(status ? { status: status as UserStatus } : {}),
  };

  const [total, users] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        status: true,
        createdAt: true,
        platformAdmin: { select: { role: true, revokedAt: true } },
        _count: { select: { memberships: true } },
      },
    }),
  ]);

  function hrefFor(p: number) {
    const params = new URLSearchParams(sp);
    params.set("page", String(p));
    return `/admin/users?${params.toString()}`;
  }
  const pages = Math.ceil(total / PAGE_SIZE);
  const prevHref = page > 1 ? hrefFor(page - 1) : undefined;
  const nextHref = page < pages ? hrefFor(page + 1) : undefined;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Users"
        description={`${total.toLocaleString()} registered account${total === 1 ? "" : "s"}`}
      />

      <FilterBar
        searchKey="q"
        searchPlaceholder="Search name, email, phone…"
        selects={[
          {
            key: "status",
            label: "Status",
            options: [
              { value: "ACTIVE", label: "Active" },
              { value: "SUSPENDED", label: "Suspended" },
              { value: "DELETED", label: "Deleted" },
            ],
          },
        ]}
      />

      <Card>
        <TableWrap>
          <Table>
            <thead>
              <tr>
                <Th>Name</Th>
                <Th>Email</Th>
                <Th>Phone</Th>
                <Th>Status</Th>
                <Th>Businesses</Th>
                <Th>Platform role</Th>
                <Th>Joined</Th>
              </tr>
            </thead>
            <tbody>
              {users.length === 0 ? (
                <tr>
                  <Td colSpan={7}>
                    <AdminEmptyState title="No users found" description="Try adjusting your search or filters." />
                  </Td>
                </tr>
              ) : (
                users.map((u) => {
                  const activeAdmin =
                    u.platformAdmin && u.platformAdmin.revokedAt === null
                      ? u.platformAdmin.role
                      : null;
                  return (
                    <tr key={u.id} className="hover:bg-ink-50">
                      <Td>
                        <Link
                          href={`/admin/users/${u.id}`}
                          className="font-medium text-ink-900 hover:text-brand-700 hover:underline"
                        >
                          {u.name}
                        </Link>
                      </Td>
                      <Td className="text-ink-600">{u.email ?? "—"}</Td>
                      <Td className="text-ink-600">{u.phone ?? "—"}</Td>
                      <Td>
                        <StatusBadge status={u.status} />
                      </Td>
                      <Td align="right">{u._count.memberships}</Td>
                      <Td>
                        {activeAdmin ? (
                          <span className="text-xs font-medium text-brand-700">
                            {activeAdmin.replace("_", " ").toLowerCase()}
                          </span>
                        ) : (
                          <span className="text-ink-400">—</span>
                        )}
                      </Td>
                      <Td className="text-ink-500">{formatDate(u.createdAt)}</Td>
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
