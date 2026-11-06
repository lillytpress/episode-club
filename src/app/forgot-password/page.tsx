import Link from "next/link";
import { AuthShell } from "@/components/auth/AuthShell";
import { PasswordLinkForm } from "@/components/auth/PasswordLinkForm";

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      emoji="🔑"
      title="Forgot password?"
      subtitle="No worries. We'll email you a link to set a new one."
      frame="bg-butter"
      footer={<Link href="/login" className="font-semibold text-peach-deep underline">← Back to log in</Link>}
    >
      <PasswordLinkForm mode="reset" />
    </AuthShell>
  );
}
