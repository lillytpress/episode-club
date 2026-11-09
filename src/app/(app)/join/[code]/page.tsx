import Link from "next/link";
import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/supabase/server";
import { JoinForm } from "@/components/JoinForm";
import { Icon } from "@/components/Icon";
import { EmptyState } from "@/components/EmptyState";
import { StaticTvScene } from "@/components/Scenes";

type Preview = { name: string; emoji: string; member_count: number };

export default async function JoinByLinkPage({ params }: { params: Promise<{ code: string }> }) {
  const { code: rawCode } = await params;
  const code = rawCode.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const { supabase } = await requireProfile();

  const { data: preview } = await supabase.rpc("preview_club", { p_code: code }).maybeSingle<Preview>();

  if (!preview) {
    return (
      <div className="mt-10">
        <EmptyState
          as="h1"
          scene={<StaticTvScene />}
          title="No signal"
          action={<Link href="/join" className="btn btn-soft w-full">Enter a code</Link>}
        >
          That invite doesn&apos;t match a club. Ask your friend for a fresh code.
        </EmptyState>
      </div>
    );
  }

  // Already a member? Skip straight to the club.
  const { data: club } = await supabase.from("clubs").select("id").eq("invite_code", code).maybeSingle();
  if (club) redirect(`/clubs/${club.id}`);

  const count = Number(preview.member_count);

  return (
    <div className="glow mt-8">
      <div className="marquee text-center">
        <p className="eyebrow">You&apos;re invited to a private screening</p>
        <p className="mt-4 text-6xl drop-shadow-[0_0_18px_rgb(242_181_68/0.5)]">{preview.emoji}</p>
        <h1 className="display mt-3 text-5xl">{preview.name}</h1>
        <p className="mt-2 mb-6 flex items-center justify-center gap-1.5 text-sm text-muted">
          <Icon name="users" className="size-4 text-reel" />
          {count} {count === 1 ? "member" : "members"} watching together
        </p>
        <JoinForm code={code} submitLabel={<><Icon name="ticket" /> Grab a seat</>} />
      </div>
    </div>
  );
}
