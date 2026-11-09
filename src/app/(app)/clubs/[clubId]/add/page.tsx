import Link from "next/link";
import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/supabase/server";
import { ShowSearch } from "@/components/ShowSearch";
import { BackLink, SectionHeader } from "@/components/SectionHeader";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function AddShowPage({ params }: { params: Promise<{ clubId: string }> }) {
  const { clubId } = await params;
  if (!UUID_RE.test(clubId)) notFound();

  const { supabase } = await requireProfile();
  const [{ data: club }, { data: shows }] = await Promise.all([
    supabase.from("clubs").select("id, name, emoji").eq("id", clubId).maybeSingle(),
    supabase.from("club_shows").select("tmdb_id").eq("club_id", clubId).is("archived_at", null),
  ]);
  if (!club) notFound();

  return (
    <>
      <BackLink href={`/clubs/${club.id}`}>{club.emoji} {club.name}</BackLink>
      <div className="mt-4">
        <SectionHeader as="h1" eyebrow="Coming up" icon="popcorn" title="Add a show" />
      </div>
      <ShowSearch clubId={club.id} existingIds={(shows ?? []).map((s) => s.tmdb_id)} />
      <p className="mt-10 text-center text-xs text-muted">
        Show data from TMDB · <Link href="/about" className="underline underline-offset-2">About</Link>
      </p>
    </>
  );
}
