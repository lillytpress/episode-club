import Link from "next/link";
import { AuthShell } from "@/components/auth/AuthShell";
import { PasswordLinkForm } from "@/components/auth/PasswordLinkForm";

export default function CreatePasswordPage() {
  return (
    <AuthShell
      icon="lock"
      eyebrow="First screening"
      title="Create your password"
      subtitle="First time logging in? Enter the email you signed up with and we'll send a link to create your password."
      footer={<Link href="/login" className="link">← Back to log in</Link>}
    >
      <PasswordLinkForm mode="create" />
    </AuthShell>
  );
}
