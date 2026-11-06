"use client";

import Link from "next/link";
import { useActionState } from "react";
import { createClub } from "@/lib/actions/clubs";
import { CLUB_EMOJIS } from "@/lib/emoji";
import { EmojiPicker } from "@/components/EmojiPicker";
import { FormError } from "@/components/FormError";
import { SubmitButton } from "@/components/SubmitButton";

export default function NewClubPage() {
  const [state, action] = useActionState(createClub, undefined);

  return (
    <>
      <Link href="/clubs" className="text-sm font-semibold text-cocoa-soft">← Clubs</Link>
      <h1 className="mt-2 mb-5 font-display text-3xl font-semibold">Start a club 🎬</h1>

      <form action={action} className="card space-y-5">
        <div>
          <label htmlFor="name" className="label">Club name</label>
          <input id="name" name="name" required maxLength={40} placeholder="Sunday Night Snacks" className="input" />
        </div>
        <EmojiPicker name="emoji" label="Club emoji" options={CLUB_EMOJIS} />
        <FormError message={state?.error} />
        <SubmitButton pendingText="Creating…">Create club ✨</SubmitButton>
      </form>
    </>
  );
}
