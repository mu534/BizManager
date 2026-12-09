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

const PAGE_SIZE = 20;

export default async function AdminAuditPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  await adminPageGuard(["SUPER_ADMIN", "SUPPORT"]);
  const sp = await searchParams;

  const q = sp.q?.trim() ?? "";
  const actor = sp.actor?.trim() ?? "";
  const from = sp.from?.trim() ?? "";
  const to = sp.to?.trim() ?? "";
  const page = Math.max(1, parseInt(sp.page ?? "1", 10));

  // Resolve actor user IDs from name search
  let actorUserIds: string[] | undefined;
  if (actor) {
    const matchingUsers = await prisma.user.findMany({
      where: { name: { contains: actor, mode: "insensitive" } },
      select: { id: true },
    });
    actorUserIds = matchingUsers.map((u) => u.id);
  }

  const where = {
    ...(q
      ? {
          OR: [
            { action: { contains: q, mode: "insensitive" as const } },
            { targetType: { contains: q, mode: "insensitive" as const } },
            { targetId: { contains: q } },
          ],
        }
      : {}),
    ...(actorUserIds !== undefined
      ? { actorUserId: { in: actorUserIds } }
      : {}),
    ...(from || to
      ? {
          createdAt: {
            ...(from ? { gte: new Date(from) } : {}),
            ...(to ? { lte: new Date(to) } : {}),
          },
        }
      : {}),
  };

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
  const pages = Math.ceil(total / PAGE_SIZE);
  const prevHref = page > 1 ? hrefFor(page - 1) : undefined;
  const nextHref = page < pages ? hrefFor(page + 1) : undefined;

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

      {/* Actor name + date range filters */}
      <form method="get" className="flex flex-wrap items-center gap-3">
        {q && <input type="hidden" name="q" value={q} />}
        <label className="flex items-center gap-1.5 text-sm text-ink-600">
          Actor name
          <input
            type="search"
            name="actor"
            defaultValue={actor}
            placeholder="Search by name…"
            className="h-8 w-44 rounded-control border border-line bg-surface px-3 text-[13px] text-ink-900 placeholder:text-ink-400 focus:outline-none focus:ring-2 focus:ring-brand-600/40"
          />
        </label>
        <label className="flex items-center gap-1.5 text-sm text-ink-600">
          From
          <input
            type="date"
            name="from"
            defaultValue={from}
            className="h-8 rounded-control border border-line bg-surface px-2.5 text-[13px] text-ink-900 focus:outline-none focus:ring-2 focus:ring-brand-600/40"
          />
        </label>
        <label className="flex items-center gap-1.5 text-sm text-ink-600">
          To
          <input
            type="date"
            name="to"
            defaultValue={to}
            className="h-8 rounded-control border border-line bg-surface px-2.5 text-[13px] text-ink-900 focus:outline-none focus:ring-2 focus:ring-brand-600/40"
          />
        </label>
        <button
          type="submit"
          className="h-8 rounded-control border border-line-strong bg-surface px-3 text-[13px] font-medium text-ink-700 hover:bg-ink-50"
        >
          Apply
        </button>
        {(actor || from || to) && (
          <a
            href={`/admin/audit?${new URLSearchParams(q ? { q } : {}).toString()}`}
            className="text-[13px] text-brand-700 hover:underline"
          >
            Clear filters
          </a>
        )}
      </form>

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
        <Pagination page={page} pageSize={PAGE_SIZE} total={total} prevHref={prevHref} nextHref={nextHref} />
      </Card>
    </div>
  );
}
