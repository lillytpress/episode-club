"use client";

import { useActionState } from "react";
import { saveProfile } from "@/lib/actions/profile";
import { AvatarPicker } from "./AvatarPicker";
import { FormError } from "./FormError";
import { SubmitButton } from "./SubmitButton";
import { PasswordFields } from "./auth/PasswordFields";

export function ProfileForm({
  next,
  defaultName = "",
  defaultEmoji,
  submitLabel,
  withPassword = false,
  autoSaveAvatar = false,
}: {
  next: string;
  defaultName?: string;
  defaultEmoji?: string;
  submitLabel: string;
  withPassword?: boolean;
  /** Save the avatar the moment it's tapped (profile page). */
  autoSaveAvatar?: boolean;
}) {
  const [state, action] = useActionState(saveProfile, undefined);

  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="next" value={next} />
      <div>
        <label htmlFor="display_name" className="label">Screen name</label>
        <input
          id="display_name"
          name="display_name"
          required
          maxLength={30}
          defaultValue={state?.values?.display_name ?? defaultName}
          autoComplete="nickname"
          placeholder="Midnight Regular"
          className="input"
        />
      </div>
      <AvatarPicker name="avatar_emoji" label="Choose your character" defaultValue={state?.values?.avatar_emoji ?? defaultEmoji} key={state?.values?.avatar_emoji} autoSave={autoSaveAvatar} />
      {withPassword && <PasswordFields label="Create a password" />}
      <FormError message={state?.error} />
      <SubmitButton pendingText="Saving…">{submitLabel}</SubmitButton>
    </form>
  );
}
