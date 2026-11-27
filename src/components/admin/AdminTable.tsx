import type { ReactNode } from "react";
import Link from "next/link";
import { TableWrap, Table, Th, Td } from "@components/ui/primitives";
import { cn } from "@components/ui/cn";

export interface Column<K extends string> {
  key: K;
  label: string;
  align?: "right";
  sortable?: boolean;
}

interface AdminTableProps<K extends string> {
  columns: Column<K>[];
  sortKey: string;
  sortDir: "asc" | "desc";
  /** Build the href for a sort link. Receives the column key and the new dir. */
  sortHref: (key: K, dir: "asc" | "desc") => string;
  rows: ReactNode[];
  /** Rendered inside <tbody> when rows is empty. */
  emptyState?: ReactNode;
}

/** Server component — builds a table with sortable column headers via Link. */
export function AdminTable<K extends string>({
  columns,
  sortKey,
  sortDir,
  sortHref,
  rows,
  emptyState,
}: AdminTableProps<K>) {
  return (
    <TableWrap>
      <Table>
        <thead>
          <tr>
            {columns.map((col) => {
              if (!col.sortable) {
                return (
                  <Th key={col.key} align={col.align}>
                    {col.label}
                  </Th>
                );
              }
              const isActive = sortKey === col.key;
              const nextDir: "asc" | "desc" =
                isActive && sortDir === "asc" ? "desc" : "asc";
              const arrow = isActive ? (sortDir === "asc" ? " ↑" : " ↓") : "";
              return (
                <Th key={col.key} align={col.align}>
                  <Link
                    href={sortHref(col.key, nextDir)}
                    className={cn(
                      "inline-flex items-center gap-1 hover:text-ink-900",
                      isActive ? "text-ink-900" : "text-ink-500",
                    )}
                  >
                    {col.label}
                    {arrow && (
                      <span aria-hidden="true" className="text-brand-600">
                        {arrow}
                      </span>
                    )}
                  </Link>
                </Th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <Td colSpan={columns.length}>{emptyState}</Td>
            </tr>
          ) : (
            rows
          )}
        </tbody>
      </Table>
    </TableWrap>
  );
}

/** Convenience re-export so consumers import from one place. */
export { Td } from "@components/ui/primitives";
