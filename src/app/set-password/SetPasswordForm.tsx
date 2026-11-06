"use client";

import { useActionState } from "react";
import { setPassword } from "@/lib/actions/profile";
import { PasswordFields } from "@/components/auth/PasswordFields";
import { FormError } from "@/components/FormError";
import { SubmitButton } from "@/components/SubmitButton";

export function SetPasswordForm({ mode, label, button }: { mode: "create" | "reset"; label: string; button: string }) {
  const [state, action] = useActionState(setPassword, undefined);
  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="mode" value={mode} />
      <PasswordFields label={label} />
      <FormError message={state?.error} />
      <SubmitButton pendingText="Saving…">{button}</SubmitButton>
    </form>
  );
}
