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
import { AdminEmptyState } from "@components/admin/AdminEmptyState";
import { formatDateTime } from "@components/ui/format";

export const metadata: Metadata = { title: "Audit log" };
export const instant = false;

const PAGE_SIZE = 100;

export default async function AdminAuditPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  await adminPageGuard(["SUPER_ADMIN", "SUPPORT"]);
  const sp = await searchParams;

  const q = sp.q?.trim() ?? "";
  const page = Math.max(1, parseInt(sp.page ?? "1", 10));

  const where = q
    ? {
        OR: [
          { action: { contains: q, mode: "insensitive" as const } },
          { targetType: { contains: q, mode: "insensitive" as const } },
          { targetId: { contains: q } },
        ],
      }
    : {};

  const [total, entries] = await Promise.all([
    prisma.platformAuditLog.count({ where }),
    prisma.platformAuditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        action: true,
        targetType: true,
        targetId: true,
        businessId: true,
        actorUserId: true,
        createdAt: true,
        metadata: true,
      },
    }),
  ]);

  // Resolve actor names for the visible page
  const actorIds = [...new Set(entries.map((e) => e.actorUserId))];
  const actors = await prisma.user.findMany({
    where: { id: { in: actorIds } },
    select: { id: true, name: true },
  });
  const actorMap = new Map(actors.map((a) => [a.id, a.name]));

  function hrefFor(p: number) {
    const params = new URLSearchParams(sp);
    params.set("page", String(p));
    return `/admin/audit?${params.toString()}`;
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Audit log"
        description={`${total.toLocaleString()} platform event${total === 1 ? "" : "s"} — append-only`}
      />

      <FilterBar
        searchKey="q"
        searchPlaceholder="Filter by action, type, or target ID…"
      />

      <Card>
        <TableWrap>
          <Table>
            <thead>
              <tr>
                <Th>Timestamp</Th>
                <Th>Action</Th>
                <Th>Target type</Th>
                <Th>Target</Th>
                <Th>Business</Th>
                <Th>Actor</Th>
              </tr>
            </thead>
            <tbody>
              {entries.length === 0 ? (
                <tr>
                  <Td colSpan={6}>
                    <AdminEmptyState title="No audit events found" description="Try adjusting your search." />
                  </Td>
                </tr>
              ) : (
                entries.map((e) => (
                  <tr key={e.id} className="hover:bg-ink-50">
                    <Td className="whitespace-nowrap text-xs text-ink-500">
                      {formatDateTime(e.createdAt)}
                    </Td>
                    <Td className="font-mono text-xs text-ink-800">{e.action}</Td>
                    <Td className="text-xs text-ink-600">{e.targetType}</Td>
                    <Td className="font-mono text-xs text-ink-600">
                      {e.targetId.length > 12 ? `…${e.targetId.slice(-8)}` : e.targetId}
                    </Td>
                    <Td>
                      {e.businessId ? (
                        <Link
                          href={`/admin/businesses/${e.businessId}`}
                          className="text-xs text-brand-700 hover:underline"
                        >
                          view
                        </Link>
                      ) : (
                        <span className="text-ink-400">—</span>
                      )}
                    </Td>
                    <Td className="text-xs text-ink-600">
                      {actorMap.get(e.actorUserId) ?? e.actorUserId.slice(0, 8) + "…"}
                    </Td>
                  </tr>
                ))
              )}
            </tbody>
          </Table>
        </TableWrap>
        <Pagination page={page} pageSize={PAGE_SIZE} total={total} hrefFor={hrefFor} />
      </Card>
    </div>
  );
}
