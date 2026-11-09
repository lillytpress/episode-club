import { redirect } from "next/navigation";
import { getSession } from "@/lib/supabase/server";
import { safeNext } from "@/lib/safe-next";
import { ProfileForm } from "@/components/ProfileForm";
import { Icon } from "@/components/Icon";

export default async function OnboardingPage({ searchParams }: { searchParams: Promise<{ next?: string; pw?: string }> }) {
  const { next, pw } = await searchParams;
  // pw=1: they just created a password on /set-password, so don't ask again.
  const askPassword = pw !== "1";
  const destination = safeNext(next);

  const session = await getSession();
  if (!session) redirect(`/login?next=${encodeURIComponent(destination)}`);
  if (session.profile?.display_name) redirect(destination);

  return (
    <main className="safe-top mx-auto max-w-md px-5 pb-10">
      <div className="glow text-center">
        <span className="mx-auto grid size-12 place-items-center rounded-full bg-amber/10 text-amber ring-1 ring-amber/30">
          <Icon name="clapper" className="size-6" />
        </span>
        <p className="eyebrow mt-4">{askPassword ? "Email verified" : "Password saved"}</p>
        <h1 className="display mt-1 text-5xl">Roll the credits</h1>
        <p className="mt-2 mb-6 text-muted">
          {askPassword
            ? "Pick your screen name, your character and a password."
            : "Pick your screen name and your character."}
        </p>
      </div>
      <div className="card">
        <ProfileForm next={destination} defaultEmoji={session.profile?.avatar_emoji} submitLabel="Take my seat 🍿" withPassword={askPassword} />
      </div>
    </main>
  );
}
