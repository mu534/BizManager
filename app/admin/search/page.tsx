import type { Metadata } from "next";
import Link from "next/link";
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
  Badge,
} from "@components/ui/primitives";
import { StatusBadge } from "@components/admin/StatusBadge";
import { AdminEmptyState } from "@components/admin/AdminEmptyState";

export const metadata: Metadata = { title: "Search" };
export const instant = false;

const LIMIT = 20;

export default async function AdminSearchPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const admin = await adminPageGuard();
  const sp = await searchParams;
  const q = sp.q?.trim() ?? "";

  if (!q) {
    return (
      <div className="space-y-4">
        <PageHeader title="Search" description="Search across the platform" />
        <Card>
          <div className="px-5 py-10 text-center text-sm text-ink-500">
            Enter a search term in the search bar above.
          </div>
        </Card>
      </div>
    );
  }

  const isSuperAdmin = admin.role === "SUPER_ADMIN";
  const isFinance = admin.role === "FINANCE" || isSuperAdmin;
  const isSupport = admin.role === "SUPPORT" || isSuperAdmin;

  const [users, businesses, payments, tickets] = await Promise.all([
    // Users — SUPER_ADMIN only
    isSuperAdmin
      ? prisma.user.findMany({
          where: {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { email: { contains: q, mode: "insensitive" } },
            ],
          },
          take: LIMIT,
          select: { id: true, name: true, email: true, status: true },
        })
      : Promise.resolve([]),

    // Businesses — SUPER_ADMIN | FINANCE | SUPPORT
    isSuperAdmin || isFinance || isSupport
      ? prisma.business.findMany({
          where: { name: { contains: q, mode: "insensitive" } },
          take: LIMIT,
          select: { id: true, name: true, country: true, status: true },
        })
      : Promise.resolve([]),

    // Payments — SUPER_ADMIN | FINANCE
    isFinance
      ? prisma.subscriptionPayment.findMany({
          where: { reference: { contains: q, mode: "insensitive" } },
          take: LIMIT,
          select: {
            id: true,
            reference: true,
            method: true,
            amountMinor: true,
            currency: true,
            status: true,
            businessId: true,
            business: { select: { name: true } },
          },
        })
      : Promise.resolve([]),

    // Tickets — SUPER_ADMIN | SUPPORT
    isSupport
      ? prisma.supportTicket.findMany({
          where: { subject: { contains: q, mode: "insensitive" } },
          take: LIMIT,
          select: {
            id: true,
            subject: true,
            status: true,
            business: { select: { name: true } },
          },
        })
      : Promise.resolve([]),
  ]);

  const hasAnyResults =
    users.length > 0 ||
    businesses.length > 0 ||
    payments.length > 0 ||
    tickets.length > 0;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Search"
        description={`Results for "${q}"`}
      />

      {!hasAnyResults && (
        <Card>
          <AdminEmptyState
            title="No results found"
            description={`Nothing matched "${q}". Try a different search term.`}
          />
        </Card>
      )}

      {/* Users */}
      {isSuperAdmin && users.length > 0 && (
        <Card>
          <CardHeader
            title="Users"
            description={`${users.length} result${users.length === 1 ? "" : "s"}`}
          />
          <TableWrap>
            <Table>
              <thead>
                <tr>
                  <Th>Name</Th>
                  <Th>Email</Th>
                  <Th>Status</Th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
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
                    <Td>
                      <Badge tone={u.status === "ACTIVE" ? "success" : "danger"}>
                        {u.status === "ACTIVE" ? "Active" : u.status.toLowerCase()}
                      </Badge>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </TableWrap>
        </Card>
      )}

      {/* Businesses */}
      {(isSuperAdmin || isFinance || isSupport) && businesses.length > 0 && (
        <Card>
          <CardHeader
            title="Businesses"
            description={`${businesses.length} result${businesses.length === 1 ? "" : "s"}`}
          />
          <TableWrap>
            <Table>
              <thead>
                <tr>
                  <Th>Name</Th>
                  <Th>Country</Th>
                  <Th>Status</Th>
                </tr>
              </thead>
              <tbody>
                {businesses.map((b) => (
                  <tr key={b.id} className="hover:bg-ink-50">
                    <Td>
                      <Link
                        href={`/admin/businesses/${b.id}`}
                        className="font-medium text-ink-900 hover:text-brand-700 hover:underline"
                      >
                        {b.name}
                      </Link>
                    </Td>
                    <Td className="text-ink-600">{b.country}</Td>
                    <Td>
                      <StatusBadge status={b.status} />
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </TableWrap>
        </Card>
      )}

      {/* Payments */}
      {isFinance && payments.length > 0 && (
        <Card>
          <CardHeader
            title="Payments"
            description={`${payments.length} result${payments.length === 1 ? "" : "s"}`}
          />
          <TableWrap>
            <Table>
              <thead>
                <tr>
                  <Th>Business</Th>
                  <Th>Reference</Th>
                  <Th>Method</Th>
                  <Th align="right">Amount</Th>
                  <Th>Status</Th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.id} className="hover:bg-ink-50">
                    <Td>
                      <Link
                        href={`/admin/businesses/${p.businessId}`}
                        className="font-medium text-ink-900 hover:text-brand-700 hover:underline"
                      >
                        {p.business.name}
                      </Link>
                    </Td>
                    <Td className="font-mono text-xs">{p.reference}</Td>
                    <Td>
                      <Badge tone="neutral">
                        {p.method.replace("_", " ").toLowerCase()}
                      </Badge>
                    </Td>
                    <Td align="right" className="tabular-nums">
                      {p.currency} {(p.amountMinor / 100).toFixed(2)}
                    </Td>
                    <Td>
                      <StatusBadge status={p.status} />
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </TableWrap>
        </Card>
      )}

      {/* Tickets */}
      {isSupport && tickets.length > 0 && (
        <Card>
          <CardHeader
            title="Support tickets"
            description={`${tickets.length} result${tickets.length === 1 ? "" : "s"}`}
          />
          <TableWrap>
            <Table>
              <thead>
                <tr>
                  <Th>Subject</Th>
                  <Th>Business</Th>
                  <Th>Status</Th>
                </tr>
              </thead>
              <tbody>
                {tickets.map((t) => (
                  <tr key={t.id} className="hover:bg-ink-50">
                    <Td>
                      <Link
                        href={`/admin/support/${t.id}`}
                        className="font-medium text-ink-900 hover:text-brand-700 hover:underline"
                      >
                        {t.subject}
                      </Link>
                    </Td>
                    <Td className="text-ink-600">{t.business?.name ?? "—"}</Td>
                    <Td>
                      <StatusBadge status={t.status} />
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </TableWrap>
        </Card>
      )}
    </div>
  );
}
