import Link from "next/link";
import { requireProfile } from "@/lib/supabase/server";
import { ProfileForm } from "@/components/ProfileForm";
import { Notice } from "@/components/FormError";
import { Icon } from "@/components/Icon";
import { Avatar } from "@/components/Avatar";
import { DeleteAccount } from "@/components/DeleteAccount";
import { planHostedClubs } from "@/lib/account";

type HostedRow = {
  clubs: {
    id: string;
    name: string;
    emoji: string;
    club_members: { user_id: string; joined_at: string; profiles: { display_name: string | null } | null }[];
  } | null;
};

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ password?: string }> }) {
  const { password } = await searchParams;
  const { supabase, userId, profile, email } = await requireProfile();

  // Clubs you host, with their members, so the delete sheet can say who takes over (migration 0012).
  const { data: hosted } = await supabase
    .from("club_members")
    .select("clubs(id, name, emoji, club_members(user_id, joined_at, profiles(display_name)))")
    .eq("user_id", userId)
    .eq("role", "owner")
    .returns<HostedRow[]>();
  const hostedClubs = planHostedClubs(
    userId,
    (hosted ?? []).flatMap(({ clubs: c }) =>
      c
        ? [{ ...c, members: c.club_members.map((m) => ({ user_id: m.user_id, joined_at: m.joined_at, name: m.profiles?.display_name ?? null })) }]
        : [],
    ),
  );

  return (
    <>
      <header className="glow mb-6 text-center">
        <Avatar
          value={profile.avatar_emoji}
          className="mx-auto size-24 ring-2 ring-amber/60 shadow-[0_0_30px_-6px_rgb(242_181_68/0.6)]"
         
        />
        <p className="eyebrow mt-4">Starring</p>
        <h1 className="display mt-1 text-5xl">{profile.display_name}</h1>
        {email && <p className="mt-1 text-xs text-muted/80">{email}</p>}
      </header>

      {password === "saved" && (
        <div className="mb-4">
          <Notice>
            <Icon name="check" className="size-4" /> Password saved
          </Notice>
        </div>
      )}

      <section className="card">
        <ProfileForm
          next="/profile"
          defaultName={profile.display_name}
          defaultEmoji={profile.avatar_emoji}
          submitLabel="Save changes"
          autoSaveAvatar
        />
      </section>

      <div className="mt-6 grid gap-3">
        <Link href="/set-password" className="btn btn-soft w-full">
          <Icon name="key" /> Change password
        </Link>
        <form action="/auth/signout" method="post">
          <button type="submit" className="btn btn-soft w-full text-seat-bright">
            <Icon name="logout" /> Sign out
          </button>
        </form>
      </div>

      <p className="mt-8 text-center text-sm">
        <Link href="/about" className="text-muted underline underline-offset-4">About &amp; credits</Link>
      </p>
      <div className="mt-3 text-center">
        <DeleteAccount hostedClubs={hostedClubs} />
      </div>
    </>
  );
}
