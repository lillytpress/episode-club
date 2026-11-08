"use client";

import { useActionState } from "react";
import { createClub } from "@/lib/actions/clubs";
import { CLUB_EMOJIS } from "@/lib/emoji";
import { EmojiPicker } from "@/components/EmojiPicker";
import { FormError } from "@/components/FormError";
import { SubmitButton } from "@/components/SubmitButton";
import { BackLink, SectionHeader } from "@/components/SectionHeader";

export default function NewClubPage() {
  const [state, action] = useActionState(createClub, undefined);

  return (
    <>
      <BackLink href="/clubs">Clubs</BackLink>
      <div className="mt-4">
        <SectionHeader as="h1" eyebrow="Coming soon" icon="clapper" title="Start a club" />
      </div>

      <form action={action} className="card space-y-5">
        <div>
          <label htmlFor="name" className="label">Club name</label>
          <input id="name" name="name" required maxLength={40} placeholder="Sunday Night Screening" className="input" />
        </div>
        <EmojiPicker name="emoji" label="Club emblem" options={CLUB_EMOJIS} />
        <FormError message={state?.error} />
        <SubmitButton pendingText="Raising the curtain…">Open the doors 🎬</SubmitButton>
      </form>
    </>
  );
}
