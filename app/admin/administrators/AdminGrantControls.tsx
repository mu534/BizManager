"use client";

import { useRouter } from "next/navigation";
import { Select } from "@components/ui/field";
import { Button } from "@components/ui/button";
import { changeRoleAction, revokeAdminAction } from "./actions";
import type { PlatformAdminRole } from "@prisma/client";

export function ChangeRoleSelect({
  grantId,
  currentRole,
}: {
  grantId: string;
  currentRole: PlatformAdminRole;
}) {
  const router = useRouter();

  async function handleChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const newRole = e.currentTarget.value as PlatformAdminRole;
    if (newRole === currentRole) return;
    const result = await changeRoleAction(grantId, newRole);
    if (result.ok) {
      router.refresh();
    } else {
      alert(result.message ?? "Failed to change role.");
    }
  }

  return (
    <Select
      defaultValue={currentRole}
      onChange={handleChange}
      aria-label="Change role"
      className="w-36"
    >
      <option value="SUPPORT">Support</option>
      <option value="FINANCE">Finance</option>
      <option value="SUPER_ADMIN">Super admin</option>
    </Select>
  );
}

export function RevokeButton({ grantId }: { grantId: string }) {
  const router = useRouter();

  async function handleRevoke() {
    if (!confirm("Revoke this admin's access? They will immediately lose access to the console.")) return;
    const result = await revokeAdminAction(grantId);
    if (result.ok) {
      router.refresh();
    } else {
      alert(result.message ?? "Failed to revoke access.");
    }
  }

  return (
    <Button variant="danger" size="sm" onClick={handleRevoke}>
      Revoke
    </Button>
  );
}
