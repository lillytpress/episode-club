import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/supabase/server";
import { safeNext } from "@/lib/safe-next";
import { AuthShell } from "@/components/auth/AuthShell";
import { PasswordLoginForm } from "@/components/auth/PasswordLoginForm";
import { FormError, Notice } from "@/components/FormError";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string; deleted?: string }>;
}) {
  const { next, error, deleted } = await searchParams;
  const destination = safeNext(next);

  if (await getSession()) redirect(destination);

  // Dev-only: the import sits behind a build-time constant, so production bundles never include it.
  const DevPasswordLogin =
    process.env.NODE_ENV === "development" ? (await import("./DevPasswordLogin")).DevPasswordLogin : null;

  const signupHref = destination === "/home" ? "/signup" : `/signup?next=${encodeURIComponent(destination)}`;

  return (
    <AuthShell
      icon="seat"
      eyebrow="Doors are open"
      title="Welcome back"
      subtitle="Log in with your email and password."
      footer={
        <>
          New here?{" "}
          <Link href={signupHref} className="link">Create an account</Link>
        </>
      }
    >
      {deleted === "1" && (
        <div className="mb-4">
          <Notice>Your account was deleted. Thanks for watching with us.</Notice>
        </div>
      )}
      {error === "link" && (
        <div className="mb-4">
          <FormError message="That email link expired or was already used. Request a fresh one from Sign up or Forgot password." />
        </div>
      )}
      <PasswordLoginForm next={destination} />
      {DevPasswordLogin && <DevPasswordLogin next={destination} />}
    </AuthShell>
  );
}
