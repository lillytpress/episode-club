import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/supabase/server";
import { AuthShell } from "@/components/auth/AuthShell";
import { SetPasswordForm } from "./SetPasswordForm";

const COPY = {
  create: {
    icon: "lock",
    eyebrow: "First screening",
    title: "Create your password",
    subtitle: "Welcome! Pick a password so you can log in with your email from now on.",
    label: "Your password",
    button: "Create password",
  },
  reset: {
    icon: "key",
    eyebrow: "New stub",
    title: "Set a new password",
    subtitle: "Choose a new password for logging in.",
    label: "New password",
    button: "Save password",
  },
} as const;

/** Lives outside the (app) group on purpose: first-timers have no profile yet, and that's fine here. */
export default async function SetPasswordPage({ searchParams }: { searchParams: Promise<{ mode?: string }> }) {
  const { mode: rawMode } = await searchParams;
  const mode = rawMode === "create" ? "create" : "reset";
  const copy = COPY[mode];

  const session = await getSession();
  if (!session) redirect(mode === "create" ? "/create-password" : "/forgot-password");

  const backHref = session.profile?.display_name ? (mode === "create" ? "/clubs" : "/profile") : null;

  return (
    <AuthShell
      icon={copy.icon}
      eyebrow={copy.eyebrow}
      title={copy.title}
      subtitle={copy.subtitle}
      footer={backHref && <Link href={backHref} className="link">Cancel</Link>}
    >
      <SetPasswordForm mode={mode} label={copy.label} button={copy.button} />
    </AuthShell>
  );
}
