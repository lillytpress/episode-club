import Link from "next/link";
import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/supabase/server";
import { JoinForm } from "@/components/JoinForm";

type Preview = { name: string; emoji: string; member_count: number };

export default async function JoinByLinkPage({ params }: { params: Promise<{ code: string }> }) {
  const { code: rawCode } = await params;
  const code = rawCode.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const { supabase } = await requireProfile();

  const { data: preview } = await supabase.rpc("preview_club", { p_code: code }).maybeSingle<Preview>();

  if (!preview) {
    return (
      <div className="card mt-10 text-center">
        <p className="text-5xl">📡</p>
        <h1 className="mt-2 font-display text-2xl">No signal…</h1>
        <p className="mt-1 text-cocoa-soft">That invite link doesn&apos;t match a club. Ask your friend for a fresh code.</p>
        <Link href="/join" className="btn btn-soft mt-4 w-full">Enter a code</Link>
      </div>
    );
  }

  // Already a member? Skip straight to the club.
  const { data: club } = await supabase.from("clubs").select("id").eq("invite_code", code).maybeSingle();
  if (club) redirect(`/clubs/${club.id}`);

  return (
    <div className="tv mt-8 bg-butter">
      <div className="tv-screen text-center">
        <p className="text-sm text-cocoa-soft">You&apos;re invited to</p>
        <p className="mt-2 text-6xl">{preview.emoji}</p>
        <h1 className="mt-2 font-display text-3xl font-semibold">{preview.name}</h1>
        <p className="mt-1 mb-5 text-cocoa-soft">
          {preview.member_count} {Number(preview.member_count) === 1 ? "member" : "members"} watching together
        </p>
        <JoinForm code={code} submitLabel="Grab a seat 🛋️" />
      </div>
      <div className="tv-knobs" aria-hidden><span /><span /></div>
    </div>
  );
}
