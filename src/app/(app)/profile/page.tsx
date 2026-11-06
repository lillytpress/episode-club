import Link from "next/link";
import { requireProfile } from "@/lib/supabase/server";
import { ProfileForm } from "@/components/ProfileForm";

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ password?: string }> }) {
  const { password } = await searchParams;
  const { profile, email } = await requireProfile();

  return (
    <>
      <header className="mb-5 text-center">
        <p className="text-6xl">{profile.avatar_emoji}</p>
        <h1 className="mt-2 font-display text-3xl font-semibold">{profile.display_name}</h1>
        {email && <p className="text-sm text-cocoa-soft">{email}</p>}
      </header>

      {password === "saved" && (
        <p role="status" className="mb-4 rounded-2xl bg-mint/80 px-4 py-3 text-center font-semibold">🔑 Password saved!</p>
      )}

      <section className="card">
        <ProfileForm
          next="/profile"
          defaultName={profile.display_name}
          defaultEmoji={profile.avatar_emoji}
          submitLabel="Save changes"
        />
      </section>

      <Link href="/set-password" className="btn btn-soft mt-6 w-full">🔑 Change password</Link>

      <form action="/auth/signout" method="post" className="mt-3">
        <button type="submit" className="btn btn-soft w-full">Sign out 👋</button>
      </form>

      <p className="mt-6 text-center text-sm">
        <Link href="/about" className="text-cocoa-soft underline">About &amp; credits</Link>
      </p>
    </>
  );
}
