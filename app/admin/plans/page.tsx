import type { Metadata } from "next";
import { adminPageGuard } from "@server/auth/require-admin-page";
import { listAllPlans } from "@server/services/platform-admin.service";
import {
  Card,
  CardHeader,
  PageHeader,
  Badge,
} from "@components/ui/primitives";
import { PLANS, isPlanCode } from "@shared/plans";
import { PlanEditor } from "./PlanEditor";

export const metadata: Metadata = { title: "Plans" };
export const instant = false;

function formatMinor(minor: number, currency: string) {
  return `${currency} ${(minor / 100).toFixed(2)}`;
}

export default async function AdminPlansPage() {
  const admin = await adminPageGuard(["SUPER_ADMIN", "FINANCE"]);
  const plans = await listAllPlans();

  return (
    <div className="space-y-5">
      <PageHeader
        title="Plans"
        description="Pricing is editable. Feature entitlements and limits are defined in code and cannot be changed here."
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {plans.map((plan) => {
          const def = isPlanCode(plan.name) ? PLANS[plan.name] : null;
          return (
            <Card key={plan.id}>
              <CardHeader
                title={plan.displayName}
                action={
                  <Badge tone={plan.isActive ? "success" : "neutral"}>
                    {plan.isActive ? "Active" : "Inactive"}
                  </Badge>
                }
              />
              <div className="space-y-3 p-4">
                <div className="flex justify-between text-sm">
                  <span className="text-ink-500">Monthly price</span>
                  <span className="font-semibold tabular-nums">
                    {formatMinor(plan.monthlyPriceMinor, plan.currency)}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-ink-500">Annual discount</span>
                  <span className="font-semibold tabular-nums">
                    {(plan.annualDiscountBps / 100).toFixed(0)}%
                  </span>
                </div>
                {def && (
                  <div className="border-t border-line pt-3">
                    <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-ink-400">
                      Features (from code)
                    </p>
                    <ul className="space-y-0.5">
                      {[...def.features].map((f) => (
                        <li key={f} className="text-xs text-ink-600">
                          ✓ {f.replace(/_/g, " ").toLowerCase()}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {admin.role === "SUPER_ADMIN" && (
                  <div className="border-t border-line pt-3">
                    <PlanEditor
                      planId={plan.id}
                      monthlyPriceMinor={plan.monthlyPriceMinor}
                      annualDiscountBps={plan.annualDiscountBps}
                      isActive={plan.isActive}
                    />
                  </div>
                )}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
