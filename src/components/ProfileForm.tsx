"use client";

import { useActionState } from "react";
import { saveProfile } from "@/lib/actions/profile";
import { AVATAR_EMOJIS } from "@/lib/emoji";
import { EmojiPicker } from "./EmojiPicker";
import { FormError } from "./FormError";
import { SubmitButton } from "./SubmitButton";
import { PasswordFields } from "./auth/PasswordFields";

export function ProfileForm({
  next,
  defaultName = "",
  defaultEmoji,
  submitLabel,
  withPassword = false,
}: {
  next: string;
  defaultName?: string;
  defaultEmoji?: string;
  submitLabel: string;
  withPassword?: boolean;
}) {
  const [state, action] = useActionState(saveProfile, undefined);

  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="next" value={next} />
      <div>
        <label htmlFor="display_name" className="label">Display name</label>
        <input
          id="display_name"
          name="display_name"
          required
          maxLength={30}
          defaultValue={state?.values?.display_name ?? defaultName}
          autoComplete="nickname"
          placeholder="Couch Captain"
          className="input"
        />
      </div>
      <EmojiPicker name="avatar_emoji" label="Avatar" options={AVATAR_EMOJIS} defaultValue={state?.values?.avatar_emoji ?? defaultEmoji} key={state?.values?.avatar_emoji} />
      {withPassword && <PasswordFields label="Create a password" />}
      <FormError message={state?.error} />
      <SubmitButton pendingText="Saving…">{submitLabel}</SubmitButton>
    </form>
  );
}
