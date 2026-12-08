import type { Metadata } from "next";
import { adminPageGuard } from "@server/auth/require-admin-page";
import { prisma } from "@server/db/prisma";
import {
  Card,
  CardHeader,
  PageHeader,
  Badge,
  TableWrap,
  Table,
  Th,
  Td,
} from "@components/ui/primitives";
import { AdminEmptyState } from "@components/admin/AdminEmptyState";
import { formatDate, formatDateTime } from "@components/ui/format";

export const metadata: Metadata = { title: "Administrators" };
export const instant = false;

const ROLE_LABEL: Record<string, string> = {
  SUPER_ADMIN: "Super admin",
  FINANCE: "Finance",
  SUPPORT: "Support",
};

const ROLE_TONE: Record<string, "brand" | "info" | "neutral"> = {
  SUPER_ADMIN: "brand",
  FINANCE: "info",
  SUPPORT: "neutral",
};

export default async function AdminAdministratorsPage() {
  await adminPageGuard(["SUPER_ADMIN"]);

  const grants = await prisma.platformAdmin.findMany({
    orderBy: [{ revokedAt: "asc" }, { createdAt: "asc" }],
    select: {
      id: true,
      role: true,
      createdAt: true,
      revokedAt: true,
      user: { select: { id: true, name: true, email: true } },
    },
  });

  const active = grants.filter((g) => g.revokedAt === null);
  const revoked = grants.filter((g) => g.revokedAt !== null);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Administrators"
        description="Platform console operator grants. Grants are managed directly in the database — contact a super admin."
      />

      {/* Active grants */}
      <Card>
        <CardHeader
          title="Active grants"
          description={`${active.length} platform administrator${active.length === 1 ? "" : "s"}`}
        />
        {active.length === 0 ? (
          <AdminEmptyState title="No active grants" />
        ) : (
          <TableWrap>
            <Table>
              <thead>
                <tr>
                  <Th>Name</Th>
                  <Th>Email</Th>
                  <Th>Role</Th>
                  <Th>Granted</Th>
                </tr>
              </thead>
              <tbody>
                {active.map((g) => (
                  <tr key={g.id} className="hover:bg-ink-50">
                    <Td className="font-medium text-ink-900">{g.user.name}</Td>
                    <Td className="text-ink-600">{g.user.email ?? "—"}</Td>
                    <Td>
                      <Badge tone={ROLE_TONE[g.role] ?? "neutral"}>
                        {ROLE_LABEL[g.role] ?? g.role}
                      </Badge>
                    </Td>
                    <Td className="text-ink-500">{formatDate(g.createdAt)}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </TableWrap>
        )}
      </Card>

      {/* Revoked grants */}
      {revoked.length > 0 && (
        <Card>
          <CardHeader
            title="Revoked grants"
            description="Historical — no longer active"
          />
          <TableWrap>
            <Table>
              <thead>
                <tr>
                  <Th>Name</Th>
                  <Th>Email</Th>
                  <Th>Role</Th>
                  <Th>Granted</Th>
                  <Th>Revoked</Th>
                </tr>
              </thead>
              <tbody>
                {revoked.map((g) => (
                  <tr key={g.id} className="opacity-60 hover:opacity-80">
                    <Td className="text-ink-700">{g.user.name}</Td>
                    <Td className="text-ink-500">{g.user.email ?? "—"}</Td>
                    <Td>
                      <Badge tone="neutral">{ROLE_LABEL[g.role] ?? g.role}</Badge>
                    </Td>
                    <Td className="text-ink-500">{formatDate(g.createdAt)}</Td>
                    <Td className="text-ink-500">
                      {g.revokedAt ? formatDateTime(g.revokedAt) : "—"}
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </TableWrap>
        </Card>
      )}

      <p className="text-xs text-ink-400">
        Grant management (create / revoke) is intentionally not available through the web UI.
        Use a privileged database migration or a trusted CLI tool.
      </p>
    </div>
  );
}
