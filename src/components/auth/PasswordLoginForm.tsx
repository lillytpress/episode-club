"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { FormError } from "@/components/FormError";

/** Runs in the browser so Supabase's per-IP sign-in rate limit applies to each user, not to our server. */
export function PasswordLoginForm({ next }: { next: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError(null);

    const { error } = await createClient().auth.signInWithPassword({ email: email.trim(), password });

    if (error) {
      setPending(false);
      setPassword("");
      setError(
        error.code === "invalid_credentials"
          ? "Wrong email or password."
          : error.status === 429
            ? "Too many tries. Wait a minute and try again."
            : "Couldn't log in right now. Try again?",
      );
      return;
    }
    // The app layout sends people without a finished profile to onboarding.
    router.replace(next);
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <label htmlFor="login-email" className="label">Email</label>
        <input
          id="login-email"
          type="email"
          required
          autoComplete="username"
          inputMode="email"
          placeholder="you@example.com"
          className="input"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>
      <div>
        <div className="flex items-baseline justify-between">
          <label htmlFor="login-password" className="label">Password</label>
          <Link href="/forgot-password" className="text-sm font-semibold text-peach-deep">Forgot password?</Link>
        </div>
        <input
          id="login-password"
          type="password"
          required
          autoComplete="current-password"
          className="input"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </div>
      <FormError message={error} />
      <button type="submit" className="btn btn-primary w-full" disabled={pending}>
        {pending ? "Logging in…" : "Log in 🍿"}
      </button>
      <p className="text-center text-sm text-cocoa-soft">
        First time logging in?{" "}
        <Link href="/create-password" className="font-semibold text-peach-deep underline">Create your password</Link>
      </p>
    </form>
  );
}
