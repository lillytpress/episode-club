"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { safeNext } from "@/lib/safe-next";
import type { FormState } from "./profile";
import { passwordProblem } from "@/lib/password";

/** Test accounts only, so this can never create a pre-confirmed account for someone's real address. */
const TEST_EMAIL = /^[a-z0-9._+-]+@example\.com$/i;

/**
 * DEVELOPMENT ONLY: sign in with email + password, creating the test user on first use.
 * Users are created already confirmed via the admin API, so no email is ever sent.
 */
export async function devPasswordSignIn(_prev: FormState, formData: FormData): Promise<FormState> {
  if (process.env.NODE_ENV !== "development") {
    return { error: "Password sign-in is only available in local development." };
  }

  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const next = safeNext(String(formData.get("next") ?? ""));

  if (!TEST_EMAIL.test(email)) return { error: "Dev login only accepts test addresses like test1@example.com." };
  const problem = passwordProblem(password);
  if (problem) return { error: problem };

  const supabase = await createClient();
  let { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error?.code === "invalid_credentials") {
    // First time with this email? Create it (confirmed), then sign in.
    const { error: createError } = await createAdminClient().auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (createError) {
      const exists = createError.code === "email_exists" || createError.status === 422;
      console.error("[devPasswordSignIn] createUser failed:", createError);
      return {
        error: exists
          ? "That test user already exists with a different password."
          : `Couldn't create the test user: ${createError.message}`,
      };
    }
    ({ error } = await supabase.auth.signInWithPassword({ email, password }));
  }

  if (error) {
    console.error("[devPasswordSignIn] sign-in failed:", error);
    return { error: `Sign-in failed: ${error.message}` };
  }

  const { data: claims } = await supabase.auth.getClaims();
  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name")
    .eq("id", claims?.claims?.sub ?? "")
    .maybeSingle();

  redirect(profile?.display_name ? next : `/onboarding?next=${encodeURIComponent(next)}`);
}
