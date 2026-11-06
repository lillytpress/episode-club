import Link from "next/link";
import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/supabase/server";
import { ShowSearch } from "@/components/ShowSearch";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function AddShowPage({ params }: { params: Promise<{ clubId: string }> }) {
  const { clubId } = await params;
  if (!UUID_RE.test(clubId)) notFound();

  const { supabase } = await requireProfile();
  const [{ data: club }, { data: shows }] = await Promise.all([
    supabase.from("clubs").select("id, name, emoji").eq("id", clubId).maybeSingle(),
    supabase.from("club_shows").select("tmdb_id").eq("club_id", clubId),
  ]);
  if (!club) notFound();

  return (
    <>
      <Link href={`/clubs/${club.id}`} className="text-sm font-semibold text-cocoa-soft">← {club.emoji} {club.name}</Link>
      <h1 className="mt-2 mb-3 font-display text-3xl font-semibold">Add a show 🍿</h1>
      <ShowSearch clubId={club.id} existingIds={(shows ?? []).map((s) => s.tmdb_id)} />
      <p className="mt-8 text-center text-xs text-cocoa-soft">
        Show data from TMDB · <Link href="/about" className="underline">About</Link>
      </p>
    </>
  );
}
