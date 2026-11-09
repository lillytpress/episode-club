import { requireProfile } from "@/lib/supabase/server";
import { loadClubData } from "@/lib/home-data";
import { nowShowing } from "@/lib/home-feed";
import { SectionHeader } from "@/components/SectionHeader";
import { EmptyState } from "@/components/EmptyState";
import { CurtainScene } from "@/components/Scenes";
import { ClubCard } from "@/components/ClubCard";
import { BoxOffice, type Invite } from "@/components/BoxOffice";

type Preview = { name: string; emoji: string; member_count: number };

export default async function ClubsPage({ searchParams }: { searchParams: Promise<{ code?: string; join?: string }> }) {
  const { code: rawCode, join } = await searchParams;
  const { supabase, userId } = await requireProfile();

  // Invite links (/join/CODE) send people here with the code: name the club if it's real.
  const code = rawCode?.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8) || null;
  const [{ clubs, people, shows, watches }, preview] = await Promise.all([
    loadClubData(supabase, { full: false }),
    code
      ? supabase
          .rpc("preview_club", { p_code: code })
          .maybeSingle<Preview>()
          .then((r) => r.data)
      : null,
  ]);
  const invite: Invite | null = !code
    ? null
    : preview
      ? { kind: "valid", code, name: preview.name, emoji: preview.emoji, members: Number(preview.member_count) }
      : { kind: "invalid", code };

  return (
    <>
      <SectionHeader as="h1" eyebrow="Now showing" icon="film" title="Your clubs" />

      {!clubs.length ? (
        <EmptyState scene={<CurtainScene />} title="The house is dark">
          No clubs yet. Grab a seat with a ticket code, or start your own below.
        </EmptyState>
      ) : (
        <ul className="space-y-3">
          {clubs.map((club) => (
            <li key={club.id}>
              <ClubCard
                club={club}
                emoji={club.emoji}
                posters={club.shows.slice(0, 4).map((s) => ({ name: s.name, poster: shows.get(s.tmdbId)?.poster ?? null }))}
                playing={nowShowing(club, watches)}
                members={club.members.map((m) => ({ id: m.id, ...people.get(m.id)! }))}
                me={userId}
              />
            </li>
          ))}
        </ul>
      )}

      <BoxOffice invite={invite} focus={join === "1"} />
    </>
  );
}
