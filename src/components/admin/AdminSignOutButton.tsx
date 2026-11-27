"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { signOut } from "@client/firebase/auth-client";
import { cn } from "@components/ui/cn";
import { IconLogout } from "@components/ui/icons";

interface AdminSignOutButtonProps {
  collapsed?: boolean;
}

export function AdminSignOutButton({ collapsed = false }: AdminSignOutButtonProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleSignOut() {
    setLoading(true);
    try {
      await signOut();
    } catch {
      // Best-effort — server session was cleared by the Firebase hook.
    } finally {
      router.push("/sign-in");
    }
  }

  return (
    <button
      type="button"
      onClick={handleSignOut}
      disabled={loading}
      title={collapsed ? "Sign out" : undefined}
      aria-label="Sign out"
      className={cn(
        "flex items-center gap-2 rounded-control text-[13px] font-medium text-ink-400",
        "hover:text-danger-400 transition-colors disabled:opacity-50",
        collapsed ? "justify-center p-1.5" : "px-2.5 py-1.5",
      )}
    >
      <IconLogout size={15} className="shrink-0" />
      {!collapsed && <span>{loading ? "Signing out…" : "Sign out"}</span>}
    </button>
  );
}
