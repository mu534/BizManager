"use server";

import { adminPageGuard } from "@server/auth/require-admin-page";
import { adminReply, adminSetStatus } from "@server/services/support.service";
import type { TicketStatus } from "@shared/support-rules";

export async function replyToTicketAction(ticketId: string, body: string): Promise<void> {
  const admin = await adminPageGuard(["SUPER_ADMIN", "SUPPORT"]);
  await adminReply(admin, ticketId, body);
}

export async function setTicketStatusAction(ticketId: string, to: TicketStatus): Promise<void> {
  const admin = await adminPageGuard(["SUPER_ADMIN", "SUPPORT"]);
  await adminSetStatus(admin, ticketId, to);
}
