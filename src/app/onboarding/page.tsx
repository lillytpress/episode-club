import { redirect } from "next/navigation";
import { getSession } from "@/lib/supabase/server";
import { safeNext } from "@/lib/safe-next";
import { ProfileForm } from "@/components/ProfileForm";

export default async function OnboardingPage({ searchParams }: { searchParams: Promise<{ next?: string; pw?: string }> }) {
  const { next, pw } = await searchParams;
  // pw=1: they just created a password on /set-password, so don't ask again.
  const askPassword = pw !== "1";
  const destination = safeNext(next);

  const session = await getSession();
  if (!session) redirect(`/login?next=${encodeURIComponent(destination)}`);
  if (session.profile?.display_name) redirect(destination);

  return (
    <main className="mx-auto max-w-md px-5 py-10">
      <p className="text-center text-5xl">🎀</p>
      <h1 className="mt-2 text-center font-display text-3xl font-semibold">Welcome to the club!</h1>
      <p className="mt-1 mb-6 text-center text-cocoa-soft">{askPassword ? "Your email is verified 🎉 Now pick a name, an emoji and a password." : "Password saved 🎉 Now pick a name and an emoji."}</p>
      <div className="card">
        <ProfileForm next={destination} defaultEmoji={session.profile?.avatar_emoji} submitLabel="Let's go 🍿" withPassword={askPassword} />
      </div>
    </main>
  );
}
