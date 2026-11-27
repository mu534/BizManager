import type { ReactNode } from "react";
import type { Metadata } from "next";
import { adminPageGuard } from "@server/auth/require-admin-page";
import { pendingReviewCount } from "@server/services/subscription-payment.service";
import { prisma } from "@server/db/prisma";
import { AdminSidebar, AdminTopBar } from "@components/admin/AdminSidebar";

export const metadata: Metadata = {
  title: { default: "Platform console", template: "%s · BizManager console" },
  robots: { index: false, follow: false },
};
export const instant = false;

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const admin = await adminPageGuard();

  const [pending, openTickets] = await Promise.all([
    pendingReviewCount().catch(() => 0),
    prisma.supportTicket.count({ where: { status: { in: ["OPEN", "IN_PROGRESS"] } } }).catch(() => 0),
  ]);

  // Fetch admin name for the top bar
  const adminUser = await prisma.user.findUnique({
    where: { id: admin.userId },
    select: { name: true },
  });
  const adminName = adminUser?.name ?? "Admin";

  return (
    <div className="flex min-h-dvh bg-canvas">
      <AdminSidebar
        role={admin.role}
        adminName={adminName}
        pendingPayments={pending}
        openTickets={openTickets}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <AdminTopBar adminName={adminName} role={admin.role} />
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
