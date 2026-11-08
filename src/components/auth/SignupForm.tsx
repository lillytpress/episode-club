"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { FormError } from "@/components/FormError";
import { Icon } from "@/components/Icon";

/** Sign up: email a magic link. Clicking it verifies the email, then onboarding sets name, emoji and password. */
export function SignupForm({ next }: { next: string }) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setStatus("sending");
    setError(null);

    const { error } = await createClient().auth.signInWithOtp({
      email: email.trim(),
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
        shouldCreateUser: true,
      },
    });

    if (error) {
      setStatus("idle");
      setError(
        error.status === 429
          ? "Too many emails sent recently. Wait a bit and try again."
          : "Couldn't send the link. Check the email address?",
      );
      return;
    }
    setStatus("sent");
  }

  if (status === "sent") {
    return (
      <div className="rounded-xl bg-amber/8 p-5 text-center ring-1 ring-amber/30" role="status">
        <Icon name="mail" className="mx-auto size-9 text-amber" />
        <p className="display mt-2 text-3xl">Your ticket&apos;s in the mail</p>
        <p className="mt-1 text-muted">
          We sent a link to <strong className="text-cream">{email}</strong>. Open it in this browser to verify your email and
          finish setting up.
        </p>
        <button type="button" className="btn btn-soft mt-4 w-full" onClick={() => setStatus("idle")}>
          Use a different email
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <label htmlFor="signup-email" className="label">Email</label>
        <input
          id="signup-email"
          type="email"
          required
          autoComplete="email"
          inputMode="email"
          placeholder="you@example.com"
          className="input"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>
      <FormError message={error} />
      <button type="submit" className="btn btn-primary w-full" disabled={status === "sending"}>
        {status === "sending" ? "Sending…" : (<><Icon name="ticket" /> Email me a link</>)}
      </button>
    </form>
  );
}
