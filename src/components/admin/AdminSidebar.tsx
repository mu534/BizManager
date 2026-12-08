"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "@components/ui/cn";
import {
  IconDashboard,
  IconUsers,
  IconBuilding,
  IconWallet,
  IconSettings,
  IconMenu,
  IconClose,
  IconLogout,
  IconReceipt,
} from "@components/ui/icons";
import type { SVGProps } from "react";

// ─── Extra inline icons not in the shared set ────────────────────────────────

type SvgProps = SVGProps<SVGSVGElement> & { size?: number };

function mkSvg(d: string) {
  return function Icon({ size = 18, ...rest }: SvgProps) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        {...rest}
      >
        <path d={d} />
      </svg>
    );
  };
}

const IconShield = mkSvg(
  "M12 3 4 7v5c0 4.4 3.3 8.5 8 9.5 4.7-1 8-5.1 8-9.5V7l-8-4Z",
);
const IconClipboard = mkSvg(
  "M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 5a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2m-6 7h6m-6 4h4",
);
const IconHeadset = mkSvg(
  "M3 11h2a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H3v-7Zm0 0a9 9 0 1 1 18 0m0 0h-2a2 2 0 0 0-2 2v3a2 2 0 0 0 2 2h2v-7Z",
);
const IconTag2 = mkSvg(
  "M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82Z",
);

// ─── Types ───────────────────────────────────────────────────────────────────

type PlatformRole = "SUPER_ADMIN" | "FINANCE" | "SUPPORT";

type IconComponent = React.ComponentType<SvgProps>;

interface NavItem {
  href: string;
  label: string;
  Icon: IconComponent;
  badge?: number;
  roles?: PlatformRole[];
}

interface NavGroup {
  title: string;
  items: NavItem[];
  roles?: PlatformRole[];
}

// ─── Nav definition ───────────────────────────────────────────────────────────

function buildGroups(pendingPayments: number, openTickets: number): NavGroup[] {
  return [
    {
      title: "Overview",
      roles: ["SUPER_ADMIN"],
      items: [{ href: "/admin", label: "Overview", Icon: IconDashboard, roles: ["SUPER_ADMIN"] }],
    },
    {
      title: "Customer Management",
      roles: ["SUPER_ADMIN"],
      items: [
        { href: "/admin/users", label: "Users", Icon: IconUsers, roles: ["SUPER_ADMIN"] },
        { href: "/admin/businesses", label: "Businesses", Icon: IconBuilding, roles: ["SUPER_ADMIN"] },
      ],
    },
    {
      title: "Commercial",
      roles: ["SUPER_ADMIN", "FINANCE"],
      items: [
        {
          href: "/admin/payments",
          label: "Payments",
          Icon: IconWallet,
          badge: pendingPayments,
          roles: ["SUPER_ADMIN", "FINANCE"],
        },
        {
          href: "/admin/subscriptions",
          label: "Subscriptions",
          Icon: IconReceipt,
          roles: ["SUPER_ADMIN", "FINANCE"],
        },
        {
          href: "/admin/plans",
          label: "Plans",
          Icon: IconTag2,
          roles: ["SUPER_ADMIN", "FINANCE"],
        },
      ],
    },
    {
      title: "Platform",
      roles: ["SUPER_ADMIN"],
      items: [
        { href: "/admin/administrators", label: "Administrators", Icon: IconShield, roles: ["SUPER_ADMIN"] },
        { href: "/admin/settings", label: "Settings", Icon: IconSettings, roles: ["SUPER_ADMIN"] },
      ],
    },
    {
      title: "Operations",
      roles: ["SUPER_ADMIN", "SUPPORT"],
      items: [
        {
          href: "/admin/support",
          label: "Support",
          Icon: IconHeadset,
          badge: openTickets,
          roles: ["SUPER_ADMIN", "SUPPORT"],
        },
        {
          href: "/admin/audit",
          label: "Audit",
          Icon: IconClipboard,
          roles: ["SUPER_ADMIN", "SUPPORT"],
        },
      ],
    },
  ];
}

function roleCanSeeGroup(group: NavGroup, role: PlatformRole): boolean {
  return !group.roles || group.roles.includes(role);
}

function roleCanSeeItem(item: NavItem, role: PlatformRole): boolean {
  return !item.roles || item.roles.includes(role);
}

// ─── Single link ─────────────────────────────────────────────────────────────

function NavLink({
  item,
  collapsed,
  onClick,
}: {
  item: NavItem;
  collapsed: boolean;
  onClick?: () => void;
}) {
  const pathname = usePathname();
  const active =
    item.href === "/admin"
      ? pathname === "/admin"
      : pathname === item.href || pathname.startsWith(`${item.href}/`);
  const { Icon } = item;

  return (
    <Link
      href={item.href}
      onClick={onClick}
      title={collapsed ? item.label : undefined}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative flex items-center gap-2.5 rounded-control px-3 py-2 text-[13px] font-medium transition-colors",
        active
          ? "bg-brand-700/70 text-white"
          : "text-ink-300 hover:bg-ink-800 hover:text-white",
        collapsed && "justify-center px-2",
      )}
    >
      <Icon size={17} className="shrink-0" />
      {!collapsed && <span className="truncate">{item.label}</span>}
      {/* Badge — inline when expanded, dot when collapsed */}
      {item.badge != null && item.badge > 0 && !collapsed && (
        <span
          aria-label={`${item.badge} pending`}
          className="ml-auto inline-grid min-w-5 place-items-center rounded-full bg-warning-600 px-1.5 text-[11px] font-semibold leading-5 text-white"
        >
          {item.badge}
        </span>
      )}
      {item.badge != null && item.badge > 0 && collapsed && (
        <span
          aria-hidden="true"
          className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-warning-600"
        />
      )}
    </Link>
  );
}

// ─── Sidebar content (shared between desktop and mobile) ─────────────────────

function SidebarContent({
  role,
  pendingPayments,
  openTickets,
  collapsed,
  adminName,
  onClose,
}: {
  role: PlatformRole;
  pendingPayments: number;
  openTickets: number;
  collapsed: boolean;
  adminName: string;
  onClose?: () => void;
}) {
  const groups = buildGroups(pendingPayments, openTickets);

  return (
    <div className="flex h-full flex-col">
      {/* Brand header */}
      <div
        className={cn(
          "flex h-14 shrink-0 items-center border-b border-ink-800",
          collapsed ? "justify-center px-2" : "px-4",
        )}
      >
        {collapsed ? (
          <span className="text-base font-black text-brand-400">B</span>
        ) : (
          <>
            <span className="text-sm font-bold text-white">BizManager</span>
            <span className="ml-1.5 text-xs font-medium text-brand-400">console</span>
          </>
        )}
      </div>

      {/* Nav groups */}
      <nav aria-label="Admin navigation" className="flex-1 overflow-y-auto px-2 py-3">
        {groups.map((group) => {
          if (!roleCanSeeGroup(group, role)) return null;
          const items = group.items.filter((item) => roleCanSeeItem(item, role));
          if (items.length === 0) return null;
          return (
            <div key={group.title} className="mb-5">
              {!collapsed && (
                <p className="mb-1 px-3 text-[10px] font-semibold uppercase tracking-widest text-ink-500">
                  {group.title}
                </p>
              )}
              <ul className="space-y-0.5">
                {items.map((item) => (
                  <li key={item.href}>
                    <NavLink item={item} collapsed={collapsed} onClick={onClose} />
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </nav>

      {/* Admin footer */}
      {!collapsed && (
        <div className="shrink-0 border-t border-ink-800 px-4 py-3">
          <p className="truncate text-[13px] font-medium text-white">{adminName}</p>
          <p className="text-[11px] text-ink-400">
            {role.replace("_", " ").toLowerCase()}
          </p>
        </div>
      )}
    </div>
  );
}

// ─── Desktop + mobile sidebar ─────────────────────────────────────────────────

const LS_KEY = "bm_admin_sidebar_collapsed";

export interface AdminSidebarProps {
  role: PlatformRole;
  adminName: string;
  pendingPayments: number;
  openTickets: number;
}

export function AdminSidebar({
  role,
  adminName,
  pendingPayments,
  openTickets,
}: AdminSidebarProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  // Restore persisted state after mount (avoids hydration mismatch).
  useEffect(() => {
    try {
      if (localStorage.getItem(LS_KEY) === "true") setCollapsed(true);
    } catch {
      // localStorage unavailable
    }
  }, []);

  const toggleCollapsed = useCallback(() => {
    setCollapsed((v) => {
      const next = !v;
      try {
        localStorage.setItem(LS_KEY, String(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  // Close mobile drawer on route change.
  const pathname = usePathname();
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const sharedProps = { role, pendingPayments, openTickets, adminName };

  return (
    <>
      {/* ── Desktop sidebar ── */}
      <aside
        className={cn(
          "relative hidden lg:flex lg:flex-col lg:shrink-0 bg-ink-950 transition-[width] duration-200",
          collapsed ? "lg:w-16" : "lg:w-56",
        )}
      >
        <SidebarContent {...sharedProps} collapsed={collapsed} />
        {/* Collapse toggle */}
        <button
          type="button"
          onClick={toggleCollapsed}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="absolute -right-3 top-16 z-10 flex h-6 w-6 items-center justify-center rounded-full border border-ink-700 bg-ink-900 text-ink-400 shadow hover:text-white"
        >
          <span className="text-[9px]" aria-hidden="true">
            {collapsed ? "▶" : "◀"}
          </span>
        </button>
      </aside>

      {/* ── Mobile hamburger ── */}
      <button
        type="button"
        onClick={() => setMobileOpen(true)}
        aria-label="Open navigation"
        className="fixed left-4 top-3.5 z-30 flex h-9 w-9 items-center justify-center rounded-control bg-ink-900 text-white shadow-pop lg:hidden"
      >
        <IconMenu size={18} />
      </button>

      {/* ── Mobile overlay + drawer ── */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-ink-950/60 lg:hidden"
          aria-hidden="true"
          onClick={() => setMobileOpen(false)}
        />
      )}
      <aside
        aria-label="Mobile navigation"
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-64 bg-ink-950 transition-transform duration-200 lg:hidden",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
        )}
        aria-hidden={!mobileOpen}
      >
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation"
          className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-control text-ink-400 hover:text-white"
        >
          <IconClose size={18} />
        </button>
        <SidebarContent
          {...sharedProps}
          collapsed={false}
          onClose={() => setMobileOpen(false)}
        />
      </aside>
    </>
  );
}

// ─── Top bar ─────────────────────────────────────────────────────────────────

export function AdminTopBar({
  adminName,
  role,
}: {
  adminName: string;
  role: PlatformRole;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function handleSignOut() {
    setBusy(true);
    try {
      const { signOut } = await import("@client/firebase/auth-client");
      await signOut();
    } catch {
      // best-effort: server session was already cleared
    } finally {
      router.push("/sign-in");
    }
  }

  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between border-b border-line bg-surface px-4 pl-16 lg:pl-6">
      {/* Breadcrumbs slot — pages fill via their own PageHeader */}
      <div className="flex-1" />

      {/* Search + Profile + sign-out */}
      <div className="flex items-center gap-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const q =
              new FormData(e.currentTarget).get("q")?.toString().trim() ?? "";
            if (q) router.push(`/admin/search?q=${encodeURIComponent(q)}`);
          }}
          className="flex items-center gap-1.5"
        >
          <input
            name="q"
            type="search"
            placeholder="Search…"
            className="h-8 w-44 rounded-control border border-line bg-surface px-3 text-[13px] text-ink-900 placeholder:text-ink-400 focus:outline-none focus:ring-2 focus:ring-brand-600/40"
          />
          <button
            type="submit"
            aria-label="Search"
            className="flex h-8 w-8 items-center justify-center rounded-control border border-line bg-surface text-ink-500 hover:text-ink-900"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.35-4.35" />
            </svg>
          </button>
        </form>

        <div className="hidden flex-col items-end leading-none sm:flex">
          <span className="text-[13px] font-medium text-ink-900">{adminName}</span>
          <span className="text-[11px] text-ink-500">
            {role.replace("_", " ").toLowerCase()}
          </span>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          disabled={busy}
          aria-label="Sign out"
          className="flex items-center gap-1.5 rounded-control border border-line-strong bg-surface px-2.5 py-1.5 text-[13px] font-medium text-ink-700 hover:bg-ink-50 disabled:opacity-50"
        >
          <IconLogout size={15} />
          <span className="hidden sm:inline">{busy ? "Signing out…" : "Sign out"}</span>
        </button>
      </div>
    </header>
  );
}
