"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { FormError } from "@/components/FormError";

export type PasswordLinkMode = "reset" | "create";

const COPY = {
  reset: { button: "Send reset link 🔑", sent: "we sent a link to set a new password" },
  create: { button: "Email me a link ✨", sent: "we sent a link to create your password" },
} as const;

/** Emails a password link. "create" (first time) and "reset" use the same Supabase recovery email. */
export function PasswordLinkForm({ mode }: { mode: PasswordLinkMode }) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setStatus("sending");
    setError(null);

    const next = `/set-password?mode=${mode}`;
    const { error } = await createClient().auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
    });

    // Same result whether or not the account exists, so this can't reveal who has signed up.
    if (error && error.status === 429) {
      setStatus("idle");
      setError("Too many emails sent recently. Wait a bit and try again.");
      return;
    }
    if (error) console.error("[password-link]", error);
    setStatus("sent");
  }

  if (status === "sent") {
    return (
      <div className="rounded-3xl bg-butter/80 p-5 text-center" role="status">
        <p className="text-4xl">📬</p>
        <p className="mt-2 font-display text-xl">Check your email</p>
        <p className="mt-1 text-cocoa-soft">
          If <strong className="text-cocoa">{email}</strong> has an account, {COPY[mode].sent}. Open it in this browser.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <label htmlFor="password-link-email" className="label">Email</label>
        <input
          id="password-link-email"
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
        {status === "sending" ? "Sending…" : COPY[mode].button}
      </button>
    </form>
  );
}
