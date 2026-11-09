import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/supabase/server";

/**
 * Invite links. Members go straight to the club; everyone else lands on Clubs with the code pre-filled
 * in the Box Office (which names the club, or says the code doesn't match one).
 */
export default async function JoinByLinkPage({ params }: { params: Promise<{ code: string }> }) {
  const { code: rawCode } = await params;
  const code = rawCode.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
  const { supabase } = await requireProfile();

  // RLS: only returns the club if you're already in it.
  const { data: club } = code
    ? await supabase.from("clubs").select("id").eq("invite_code", code).maybeSingle()
    : { data: null };
  if (club) redirect(`/clubs/${club.id}`);

  redirect(code ? `/clubs?code=${code}` : "/clubs?join=1");
}
