import type { Metadata } from "next";
import { adminPageGuard } from "@server/auth/require-admin-page";
import { billingInstructions } from "@server/billing-config";
import {
  Card,
  CardHeader,
  PageHeader,
  Alert,
  Badge,
} from "@components/ui/primitives";

export const metadata: Metadata = { title: "Settings" };
export const instant = false;

export default async function AdminSettingsPage() {
  await adminPageGuard(["SUPER_ADMIN"]);
  const billing = billingInstructions();
  const hasBilling = billing.telebirr !== null || billing.bank !== null;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Settings"
        description="Platform configuration — read-only view. Change values through server environment variables."
      />

      {!hasBilling && (
        <Alert tone="danger" title="Billing not configured">
          Owners cannot subscribe until at least one payment destination is set via environment variables.
        </Alert>
      )}

      <Card>
        <CardHeader
          title="Billing payment destinations"
          description="Where owners send their subscription payments"
        />
        <dl className="divide-y divide-line">
          <div className="flex items-start justify-between gap-3 px-5 py-3 text-sm">
            <dt className="text-ink-500">Telebirr number</dt>
            <dd className="text-right font-medium text-ink-900">
              {billing.telebirr ? (
                <span>{billing.telebirr}</span>
              ) : (
                <Badge tone="danger">Not set</Badge>
              )}
            </dd>
          </div>
          <div className="flex items-start justify-between gap-3 px-5 py-3 text-sm">
            <dt className="text-ink-500">Bank transfer</dt>
            <dd className="text-right font-medium text-ink-900">
              {billing.bank ? (
                <span>{billing.bank}</span>
              ) : (
                <Badge tone="danger">Not set</Badge>
              )}
            </dd>
          </div>
        </dl>
      </Card>

      <Card className="p-4">
        <p className="text-[13px] font-semibold text-ink-500 uppercase tracking-wide mb-3">
          Environment variables
        </p>
        <ul className="space-y-2 text-sm text-ink-700">
          {[
            { key: "BILLING_TELEBIRR_NUMBER", set: !!billing.telebirr },
            { key: "BILLING_TELEBIRR_NAME", set: !!billing.telebirr },
            { key: "BILLING_BANK_NAME", set: !!billing.bank },
            { key: "BILLING_BANK_ACCOUNT", set: !!billing.bank },
            { key: "BILLING_BANK_ACCOUNT_NAME", set: !!billing.bank },
          ].map(({ key, set }) => (
            <li key={key} className="flex items-center justify-between gap-2">
              <code className="font-mono text-xs text-ink-800">{key}</code>
              <Badge tone={set ? "success" : "neutral"}>{set ? "configured" : "not set"}</Badge>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
