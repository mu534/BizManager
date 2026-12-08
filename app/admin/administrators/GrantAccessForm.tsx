"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Field, Input, Select } from "@components/ui/field";
import { Button } from "@components/ui/button";
import { grantAdminAccessFormAction } from "./actions";
import { INITIAL_FORM_STATE } from "@shared/form-state";

export function GrantAccessForm() {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(grantAdminAccessFormAction, INITIAL_FORM_STATE);

  useEffect(() => {
    if (state.ok && state.message === "Access granted.") {
      router.refresh();
    }
  }, [state, router]);

  return (
    <form action={formAction} className="space-y-4 p-5">
      <h3 className="text-[15px] font-semibold text-ink-900">Grant admin access</h3>

      {state.message && (
        <p className={`text-sm font-medium ${state.ok ? "text-success-700" : "text-danger-700"}`}>
          {state.message}
        </p>
      )}

      <div className="flex flex-wrap items-end gap-3">
        <Field label="User email" htmlFor="grant-email" className="flex-1 min-w-48">
          <Input
            id="grant-email"
            name="email"
            type="email"
            placeholder="admin@example.com"
            required
            autoComplete="off"
          />
        </Field>

        <Field label="Role" htmlFor="grant-role" className="w-44">
          <Select id="grant-role" name="role" defaultValue="SUPPORT">
            <option value="SUPPORT">Support</option>
            <option value="FINANCE">Finance</option>
            <option value="SUPER_ADMIN">Super admin</option>
          </Select>
        </Field>

        <Button type="submit" disabled={pending} className="shrink-0">
          {pending ? "Granting…" : "Grant access"}
        </Button>
      </div>
    </form>
  );
}
