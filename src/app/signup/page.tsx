import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/supabase/server";
import { safeNext } from "@/lib/safe-next";
import { AuthShell } from "@/components/auth/AuthShell";
import { SignupForm } from "@/components/auth/SignupForm";

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const destination = safeNext(next);

  if (await getSession()) redirect(destination);

  const loginHref = destination === "/clubs" ? "/login" : `/login?next=${encodeURIComponent(destination)}`;

  return (
    <AuthShell
      icon="ticket"
      eyebrow="Box office"
      title="Get your ticket"
      subtitle="Enter your email and we'll send a link to verify it. Then you'll pick a name, a character and a password."
      footer={
        <>
          Already have an account?{" "}
          <Link href={loginHref} className="link">Log in</Link>
        </>
      }
    >
      <SignupForm next={destination} />
    </AuthShell>
  );
}
