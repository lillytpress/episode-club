"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isAvatarId } from "@/lib/avatars";
import { DELETE_CONFIRM_WORD, isDeleteConfirmed } from "@/lib/account";
import { safeNext } from "@/lib/safe-next";
import { passwordProblem, passwordUpdateMessage } from "@/lib/password";

export type FormState = { error?: string; values?: Record<string, string> } | undefined;

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Sets the signed-in user's password. Re-entering the current password counts as success. */
async function updatePassword(supabase: Supabase, password: string): Promise<string | null> {
  const { error } = await supabase.auth.updateUser({ password });
  if (!error || error.code === "same_password") return null;
  console.error("[updatePassword]", error);
  return passwordUpdateMessage(error.code, "Couldn't save your password. Try again?");
}

export async function saveProfile(prev: FormState, formData: FormData): Promise<FormState> {
  const result = await saveProfileInner(prev, formData);
  // React resets the form after submit; echo values back so a typo doesn't wipe the name and emoji.
  return result && {
    ...result,
    values: { display_name: String(formData.get("display_name") ?? ""), avatar_emoji: String(formData.get("avatar_emoji") ?? "") },
  };
}

async function saveProfileInner(_prev: FormState, formData: FormData): Promise<FormState> {
  const displayName = String(formData.get("display_name") ?? "").trim();
  const avatarEmoji = formData.get("avatar_emoji");
  const next = safeNext(String(formData.get("next") ?? ""));
  // Onboarding includes password fields; the profile page doesn't.
  const withPassword = formData.has("password");
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("password_confirm") ?? "");

  if (displayName.length < 1 || displayName.length > 30) {
    return { error: "Pick a name between 1 and 30 characters." };
  }
  if (!isAvatarId(avatarEmoji)) {
    return { error: "Pick an avatar." };
  }
  if (withPassword) {
    const problem = passwordProblem(password, confirm);
    if (problem) return { error: problem };
  }

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) redirect("/login");

  if (withPassword) {
    const passwordError = await updatePassword(supabase, password);
    if (passwordError) return { error: passwordError };
  }

  // Make sure the row exists (covers accounts created before the signup trigger existed).
  const { error: ensureError } = await supabase.rpc("ensure_profile");
  if (ensureError) {
    console.error("[saveProfile] ensure_profile failed:", ensureError);
    return { error: "Couldn't set up your profile. Has migration 0002 been run in Supabase?" };
  }

  // .select() so we can tell "saved" apart from "matched 0 rows" (which is not an error in Postgres).
  const { data: updated, error } = await supabase
    .from("profiles")
    .update({ display_name: displayName, avatar_emoji: avatarEmoji })
    .eq("id", userId)
    .select("id");

  if (error) {
    console.error("[saveProfile] update failed:", error);
    return { error: "Couldn't save your profile. Try again?" };
  }
  if (!updated?.length) {
    console.error("[saveProfile] update matched 0 rows for user", userId);
    return { error: "Couldn't find your profile to save. Try signing out and back in." };
  }

  revalidatePath("/", "layout");
  redirect(next);
}

export type AvatarResult = { ok: true } | { ok: false; error: string };

/** Saves only the avatar, the moment one is tapped on the profile page. */
export async function saveAvatar(avatarId: string): Promise<AvatarResult> {
  if (!isAvatarId(avatarId)) return { ok: false, error: "Pick an avatar." };

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) return { ok: false, error: "You're signed out. Log in again to change your avatar." };

  const { data: updated, error } = await supabase
    .from("profiles")
    .update({ avatar_emoji: avatarId })
    .eq("id", userId)
    .select("id");
  if (error || !updated?.length) {
    console.error("[saveAvatar] update failed:", error ?? "matched 0 rows");
    return { ok: false, error: "Couldn't save your avatar. Try again?" };
  }

  // Re-render every page (headers, member lists, the nav) with the new face.
  revalidatePath("/", "layout");
  return { ok: true };
}

export type DeleteAccountResult = { ok: false; error: string };

/**
 * Permanently deletes the signed-in user's account (migration 0012): hands off clubs they host,
 * deletes clubs they're alone in, and removes their logs, ratings and reviews. Then signs them out.
 */
export async function deleteAccount(confirm: string): Promise<DeleteAccountResult> {
  // Checked again here, not just in the browser.
  if (!isDeleteConfirmed(confirm)) {
    return { ok: false, error: `Type ${DELETE_CONFIRM_WORD} to confirm.` };
  }

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) return { ok: false, error: "You're signed out. Log in again to delete your account." };

  // The id comes from the verified session, never from the request. Only service_role may run this.
  const { error } = await createAdminClient().rpc("delete_account", { p_user_id: userId });
  if (error) {
    console.error("[deleteAccount] delete_account failed:", error);
    return { ok: false, error: "Couldn't delete your account. Nothing was changed. Try again?" };
  }

  // The account is gone; clear this browser's session cookies without asking the server about it.
  await supabase.auth.signOut({ scope: "local" });
  revalidatePath("/", "layout");
  redirect("/login?deleted=1");
}

/** Used by /set-password: after "Forgot password?", or to change it from the profile page. */
export async function setPassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("password_confirm") ?? "");
  const problem = passwordProblem(password, confirm);
  if (problem) return { error: problem };

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) redirect("/login");

  const passwordError = await updatePassword(supabase, password);
  if (passwordError) return { error: passwordError };

  const { data: profile } = await supabase.from("profiles").select("display_name").eq("id", userId).maybeSingle();
  // No profile yet → onboarding (skipping its password step, since they just made one).
  if (!profile?.display_name) redirect("/onboarding?pw=1");
  redirect(formData.get("mode") === "create" ? "/home" : "/profile?password=saved");
}
