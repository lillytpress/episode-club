"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { CLUB_EMOJIS, isAllowedEmoji } from "@/lib/emoji";
import type { FormState } from "./profile";

export async function createClub(_prev: FormState, formData: FormData): Promise<FormState> {
  const name = String(formData.get("name") ?? "").trim();
  const emoji = formData.get("emoji");

  if (name.length < 1 || name.length > 40) return { error: "Club names need 1 to 40 characters." };
  if (!isAllowedEmoji(CLUB_EMOJIS, emoji)) return { error: "Pick a club emoji." };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_club", { p_name: name, p_emoji: emoji }).single<{ id: string }>();

  if (error || !data) return { error: "Couldn't create the club. Try again?" };

  revalidatePath("/clubs");
  revalidatePath("/home");
  redirect(`/clubs/${data.id}?new=1`);
}

/** Strips spaces/dashes and uppercases, so "abc-23x" works. */
function normalizeCode(raw: unknown) {
  return String(raw ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export async function joinClub(_prev: FormState, formData: FormData): Promise<FormState> {
  const code = normalizeCode(formData.get("code"));
  if (!/^[A-HJ-NP-Z2-9]{6}$/.test(code)) {
    return { error: "Invite codes are 6 letters/numbers, like K7PQ2M." };
  }

  const supabase = await createClient();
  const { data: clubId, error } = await supabase.rpc("join_club", { p_code: code });

  if (error) {
    return { error: error.code === "P0002" ? "No club found with that code. Double-check it?" : "Couldn't join right now. Try again?" };
  }

  revalidatePath("/clubs");
  revalidatePath("/home");
  redirect(`/clubs/${clubId as string}?joined=1`);
}

export type RenameResult = { ok: true; name: string } | { ok: false; error: string };

/**
 * Host only. RLS ("clubs: owner updates", migration 0001) is what enforces it: for anyone else the
 * update matches no rows, which we report as an error.
 */
export async function renameClub(clubId: string, rawName: string): Promise<RenameResult> {
  const name = rawName.trim();
  if (name.length < 1 || name.length > 40) return { ok: false, error: "Club names need 1 to 40 characters." };

  const supabase = await createClient();
  const { data, error } = await supabase.from("clubs").update({ name }).eq("id", clubId).select("name");

  if (error || !data?.length) {
    if (error) console.error("[renameClub] update failed:", error);
    return { ok: false, error: error ? "Couldn't rename the club. Try again?" : "Only the host can rename this club." };
  }

  revalidatePath("/clubs");
  revalidatePath("/home");
  revalidatePath(`/clubs/${clubId}`);
  return { ok: true, name: data[0].name as string };
}
