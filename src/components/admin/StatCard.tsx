import type { ReactNode } from "react";
import { Card } from "@components/ui/primitives";
import { cn } from "@components/ui/cn";

type Tone = "neutral" | "positive" | "negative";

interface StatCardProps {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  tone?: Tone;
  emphasis?: boolean;
  /** Optional icon slot rendered above the value. */
  icon?: ReactNode;
  /** Optional trend indicator, e.g. "+12% vs last month". */
  trend?: ReactNode;
}

export function StatCard({
  label,
  value,
  sub,
  tone = "neutral",
  emphasis = false,
  icon,
  trend,
}: StatCardProps) {
  return (
    <Card
      className={cn(
        "p-4",
        emphasis && "border-brand-600/30 bg-brand-50/40",
      )}
    >
      {icon && (
        <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-card bg-brand-50 text-brand-700">
          {icon}
        </div>
      )}
      <p className="text-[13px] font-medium text-ink-500">{label}</p>
      <p
        className={cn(
          "mt-1.5 text-[22px] font-semibold leading-tight tracking-tight tabular-nums sm:text-2xl",
          tone === "negative"
            ? "text-danger-700"
            : tone === "positive"
              ? "text-brand-700"
              : "text-ink-900",
        )}
      >
        {value}
      </p>
      {sub && <p className="mt-1 text-xs text-ink-500">{sub}</p>}
      {trend && <p className="mt-1 text-xs text-ink-400">{trend}</p>}
    </Card>
  );
}
