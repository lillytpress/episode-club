import Link from "next/link";
import { AuthShell } from "@/components/auth/AuthShell";
import { PasswordLinkForm } from "@/components/auth/PasswordLinkForm";

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      icon="key"
      eyebrow="Lost your stub?"
      title="Forgot password"
      subtitle="No worries. We'll email you a link to set a new one."
      footer={<Link href="/login" className="link">← Back to log in</Link>}
    >
      <PasswordLinkForm mode="reset" />
    </AuthShell>
  );
}
