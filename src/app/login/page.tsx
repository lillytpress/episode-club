import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/supabase/server";
import { safeNext } from "@/lib/safe-next";
import { AuthShell } from "@/components/auth/AuthShell";
import { PasswordLoginForm } from "@/components/auth/PasswordLoginForm";
import { FormError } from "@/components/FormError";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { next, error } = await searchParams;
  const destination = safeNext(next);

  if (await getSession()) redirect(destination);

  // Dev-only: the import sits behind a build-time constant, so production bundles never include it.
  const DevPasswordLogin =
    process.env.NODE_ENV === "development" ? (await import("./DevPasswordLogin")).DevPasswordLogin : null;

  const signupHref = destination === "/clubs" ? "/signup" : `/signup?next=${encodeURIComponent(destination)}`;

  return (
    <AuthShell
      emoji="🛋️"
      title="Welcome back!"
      subtitle="Log in with your email and password."
      footer={
        <>
          New here?{" "}
          <Link href={signupHref} className="font-semibold text-peach-deep underline">Create an account</Link>
        </>
      }
    >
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
