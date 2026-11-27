import type { ReactNode } from "react";
import { EmptyState } from "@components/ui/primitives";

interface AdminEmptyStateProps {
  title?: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
}

export function AdminEmptyState({
  title = "Nothing here yet",
  description = "No records match your current filters.",
  icon,
  action,
}: AdminEmptyStateProps) {
  return (
    <EmptyState
      title={title}
      description={description}
      icon={icon}
      action={action}
    />
  );
}
