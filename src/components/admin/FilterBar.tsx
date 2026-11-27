"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { useCallback, useTransition } from "react";
import { SearchInput, Select } from "@components/ui/field";
import { cn } from "@components/ui/cn";

export interface FilterOption {
  value: string;
  label: string;
}

export interface FilterSelect {
  key: string;
  label: string;
  options: FilterOption[];
}

interface FilterBarProps {
  searchKey?: string;
  searchPlaceholder?: string;
  selects?: FilterSelect[];
  className?: string;
}

/**
 * Client component — updates URL search params on change without a form
 * submit, so the server component re-renders with the new filters.
 */
export function FilterBar({
  searchKey = "q",
  searchPlaceholder = "Search…",
  selects = [],
  className,
}: FilterBarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [, startTransition] = useTransition();

  const update = useCallback(
    (key: string, value: string) => {
      const next = new URLSearchParams(params.toString());
      if (value) {
        next.set(key, value);
      } else {
        next.delete(key);
      }
      // Always reset to page 1 when filtering.
      next.delete("page");
      startTransition(() => {
        router.push(`${pathname}?${next.toString()}`);
      });
    },
    [router, pathname, params],
  );

  return (
    <div className={cn("flex flex-wrap gap-3", className)}>
      <SearchInput
        defaultValue={params.get(searchKey) ?? ""}
        placeholder={searchPlaceholder}
        onChange={(e) => update(searchKey, e.currentTarget.value)}
        className="w-56 min-w-0 flex-1 sm:flex-none"
        aria-label={searchPlaceholder}
      />
      {selects.map((s) => (
        <Select
          key={s.key}
          defaultValue={params.get(s.key) ?? ""}
          onChange={(e) => update(s.key, e.currentTarget.value)}
          aria-label={s.label}
          className="w-44 min-w-0"
        >
          <option value="">{s.label}: All</option>
          {s.options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      ))}
    </div>
  );
}
