"use client";

import { useActionState } from "react";
import { joinClub } from "@/lib/actions/clubs";
import { FormError } from "./FormError";
import { SubmitButton } from "./SubmitButton";

export function JoinForm({ code, submitLabel = "Join club 🎟️" }: { code?: string; submitLabel?: string }) {
  const [state, action] = useActionState(joinClub, undefined);

  return (
    <form action={action} className="space-y-4">
      {code ? (
        <input type="hidden" name="code" value={code} />
      ) : (
        <div>
          <label htmlFor="code" className="label">Invite code</label>
          <input
            id="code"
            name="code"
            required
            maxLength={8}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            placeholder="K7PQ2M"
            className="input text-center font-display text-2xl tracking-[0.3em] uppercase"
          />
        </div>
      )}
      <FormError message={state?.error} />
      <SubmitButton pendingText="Joining…">{submitLabel}</SubmitButton>
    </form>
  );
}
