"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@components/ui/button";
import { Field, Input } from "@components/ui/field";
import { updatePlanDirectAction } from "./actions";

interface PlanEditorProps {
  planId: string;
  monthlyPriceMinor: number;
  annualDiscountBps: number;
  isActive: boolean;
}

export function PlanEditor({
  planId,
  monthlyPriceMinor,
  annualDiscountBps,
  isActive,
}: PlanEditorProps) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [price, setPrice] = useState((monthlyPriceMinor / 100).toFixed(2));
  const [discount, setDiscount] = useState((annualDiscountBps / 100).toFixed(0));
  const [active, setActive] = useState(isActive);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!editing) {
    return (
      <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
        Edit pricing
      </Button>
    );
  }

  async function handleSave() {
    const priceMinor = Math.round(parseFloat(price) * 100);
    const bps = Math.round(parseFloat(discount) * 100);
    if (!Number.isFinite(priceMinor) || priceMinor < 0) {
      setError("Enter a valid price.");
      return;
    }
    if (!Number.isFinite(bps) || bps < 0 || bps > 10000) {
      setError("Discount must be 0–100%.");
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await updatePlanDirectAction({ planId, monthlyPriceMinor: priceMinor, annualDiscountBps: bps, isActive: active });
      setEditing(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update plan.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <Field label="Monthly price (ETB)" htmlFor={`price-${planId}`}>
        <Input
          id={`price-${planId}`}
          type="number"
          step="0.01"
          min="0"
          value={price}
          onChange={(e) => setPrice(e.currentTarget.value)}
          disabled={busy}
        />
      </Field>
      <Field label="Annual discount (%)" htmlFor={`discount-${planId}`}>
        <Input
          id={`discount-${planId}`}
          type="number"
          step="1"
          min="0"
          max="100"
          value={discount}
          onChange={(e) => setDiscount(e.currentTarget.value)}
          disabled={busy}
        />
      </Field>
      <label className="flex items-center gap-2 text-sm text-ink-800">
        <input
          type="checkbox"
          checked={active}
          onChange={(e) => setActive(e.currentTarget.checked)}
          disabled={busy}
          className="h-4 w-4 rounded"
        />
        Active (shown to customers)
      </label>
      {error && <p className="text-xs font-medium text-danger-600">{error}</p>}
      <div className="flex gap-2">
        <Button size="sm" onClick={handleSave} loading={busy}>
          Save
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setEditing(false)} disabled={busy}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
