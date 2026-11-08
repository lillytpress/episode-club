"use client";

import { useActionState } from "react";
import { devPasswordSignIn } from "@/lib/actions/dev-auth";
import { FormError } from "@/components/FormError";
import { SubmitButton } from "@/components/SubmitButton";
import { Icon } from "@/components/Icon";

/** Rendered only when NODE_ENV === "development" (see login/page.tsx). */
export function DevPasswordLogin({ next }: { next: string }) {
  const [state, action] = useActionState(devPasswordSignIn, undefined);

  return (
    <details className="mt-5 rounded-xl border border-dashed border-reel/40 bg-reel/5 p-4">
      <summary className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-reel"><Icon name="wrench" className="size-4" /> Dev login (local only)</summary>
      <p className="mt-2 text-sm text-muted">
        Signs in with a password, creating the test user on first use. No email is sent. Use <code>@example.com</code> addresses.
      </p>
      <form action={action} className="mt-3 space-y-3">
        <input type="hidden" name="next" value={next} />
        <input name="email" type="email" required placeholder="test1@example.com" autoComplete="username" className="input" aria-label="Test email" />
        <input name="password" type="password" required minLength={8} placeholder="password (8+ chars)" autoComplete="current-password" className="input" aria-label="Test password" />
        <FormError message={state?.error} />
        <SubmitButton className="btn btn-soft w-full" pendingText="Signing in…">Sign in with password</SubmitButton>
      </form>
    </details>
  );
}
