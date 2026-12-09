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
  Badge,
  LinkTabs,
  Pagination,
} from "@components/ui/primitives";
import { FilterBar } from "@components/admin/FilterBar";
import { StatusBadge } from "@components/admin/StatusBadge";
import { AdminEmptyState } from "@components/admin/AdminEmptyState";
import { formatDateTime } from "@components/ui/format";
import type { TicketStatus } from "@shared/support-rules";
import { isTicketStatus } from "@shared/support-rules";

export const metadata: Metadata = { title: "Support" };
export const instant = false;

const PAGE_SIZE = 20;

export default async function AdminSupportPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  await adminPageGuard(["SUPER_ADMIN", "SUPPORT"]);
  const sp = await searchParams;

  const rawStatus = sp.status ?? "";
  const statusFilter: TicketStatus | undefined = isTicketStatus(rawStatus)
    ? rawStatus
    : undefined;

  const q = sp.q?.trim() ?? "";
  const page = Math.max(1, parseInt(sp.page ?? "1", 10));

  const where = {
    ...(statusFilter
      ? { status: statusFilter }
      : { status: { not: "CLOSED" as const } }),
    ...(q
      ? {
          OR: [
            { subject: { contains: q, mode: "insensitive" as const } },
            {
              business: {
                name: { contains: q, mode: "insensitive" as const },
              },
            },
          ],
        }
      : {}),
  };

  const [total, tickets] = await Promise.all([
    prisma.supportTicket.count({ where }),
    prisma.supportTicket.findMany({
      where,
      orderBy: [{ status: "asc" }, { updatedAt: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        subject: true,
        status: true,
        createdAt: true,
        updatedAt: true,
        business: { select: { name: true } },
        createdBy: { select: { name: true } },
        messages: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { body: true, authorKind: true, createdAt: true },
        },
      },
    }),
  ]);

  const now = Date.now();

  function hrefFor(p: number) {
    const params = new URLSearchParams(sp);
    params.set("page", String(p));
    return `/admin/support?${params.toString()}`;
  }
  const pages = Math.ceil(total / PAGE_SIZE);
  const prevHref = page > 1 ? hrefFor(page - 1) : undefined;
  const nextHref = page < pages ? hrefFor(page + 1) : undefined;

  const tabs = [
    {
      label: "Open & in progress",
      href: "/admin/support",
      active: !statusFilter,
    },
    {
      label: "Resolved",
      href: "/admin/support?status=RESOLVED",
      active: statusFilter === "RESOLVED",
    },
    {
      label: "Closed",
      href: "/admin/support?status=CLOSED",
      active: statusFilter === "CLOSED",
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader title="Support" description="Customer support requests" />

      <LinkTabs items={tabs} />

      <FilterBar
        searchKey="q"
        searchPlaceholder="Search subject or business name…"
      />

      <Card>
        <TableWrap>
          <Table>
            <thead>
              <tr>
                <Th>Subject</Th>
                <Th>Business</Th>
                <Th>Opened by</Th>
                <Th>Status</Th>
                <Th>Age</Th>
                <Th>Latest message</Th>
                <Th>Last activity</Th>
              </tr>
            </thead>
            <tbody>
              {tickets.length === 0 ? (
                <tr>
                  <Td colSpan={7}>
                    <AdminEmptyState
                      title="No tickets"
                      description={
                        statusFilter
                          ? `No ${statusFilter.toLowerCase()} tickets.`
                          : "No open tickets."
                      }
                    />
                  </Td>
                </tr>
              ) : (
                tickets.map((t) => {
                  const ageDays = Math.floor(
                    (now - t.createdAt.getTime()) / 86400000,
                  );
                  const lastMsg = t.messages[0];
                  return (
                    <tr key={t.id} className="hover:bg-ink-50">
                      <Td>
                        <Link
                          href={`/admin/support/${t.id}`}
                          className="font-medium text-ink-900 hover:text-brand-700 hover:underline"
                        >
                          {t.subject}
                        </Link>
                      </Td>
                      <Td className="text-ink-600">
                        {t.business?.name ?? "—"}
                      </Td>
                      <Td className="text-ink-600">
                        {t.createdBy?.name ?? "—"}
                      </Td>
                      <Td>
                        <StatusBadge status={t.status} />
                      </Td>
                      <Td className="text-ink-500 whitespace-nowrap">
                        {ageDays === 0 ? "Today" : `${ageDays}d`}
                      </Td>
                      <Td className="max-w-[200px]">
                        {lastMsg ? (
                          <span className="text-xs text-ink-600">
                            <Badge
                              tone={
                                lastMsg.authorKind === "SUPPORT"
                                  ? "brand"
                                  : "neutral"
                              }
                              className="mr-1"
                            >
                              {lastMsg.authorKind === "SUPPORT"
                                ? "Support"
                                : "Customer"}
                            </Badge>
                            {lastMsg.body.length > 60
                              ? lastMsg.body.slice(0, 60) + "…"
                              : lastMsg.body}
                          </span>
                        ) : (
                          <span className="text-ink-400">—</span>
                        )}
                      </Td>
                      <Td className="text-ink-500">
                        {formatDateTime(t.updatedAt)}
                      </Td>
                    </tr>
                  );
                })
              )}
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
    </div>
  );
}
