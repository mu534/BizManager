import { Badge, type Tone } from "@components/ui/primitives";

type StatusString =
  // BusinessStatus / UserStatus
  | "ACTIVE"
  | "SUSPENDED"
  | "DELETED"
  // SupportTicket status
  | "OPEN"
  | "IN_PROGRESS"
  | "RESOLVED"
  | "CLOSED"
  // SubscriptionPayment status
  | "PENDING"
  | "APPROVED"
  | "REJECTED"
  // Subscription status
  | "TRIAL"
  | "PAST_DUE"
  | "CANCELLED"
  | "EXPIRED";

const STATUS_TONE: Record<StatusString, Tone> = {
  ACTIVE: "success",
  SUSPENDED: "warning",
  DELETED: "danger",
  OPEN: "info",
  IN_PROGRESS: "brand",
  RESOLVED: "success",
  CLOSED: "neutral",
  PENDING: "warning",
  APPROVED: "success",
  REJECTED: "danger",
  TRIAL: "brand",
  PAST_DUE: "warning",
  CANCELLED: "neutral",
  EXPIRED: "danger",
};

const STATUS_LABEL: Record<StatusString, string> = {
  ACTIVE: "Active",
  SUSPENDED: "Suspended",
  DELETED: "Deleted",
  OPEN: "Open",
  IN_PROGRESS: "In progress",
  RESOLVED: "Resolved",
  CLOSED: "Closed",
  PENDING: "Pending",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  TRIAL: "Trial",
  PAST_DUE: "Past due",
  CANCELLED: "Cancelled",
  EXPIRED: "Expired",
};

export function StatusBadge({ status }: { status: string }) {
  const known = status as StatusString;
  const tone: Tone = STATUS_TONE[known] ?? "neutral";
  const label = STATUS_LABEL[known] ?? status;
  return <Badge tone={tone}>{label}</Badge>;
}
