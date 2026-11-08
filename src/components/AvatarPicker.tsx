"use client";

import { useState, useTransition } from "react";
import { saveAvatar } from "@/lib/actions/profile";
import { AVATARS, isAvatarId } from "@/lib/avatars";
import { AvatarPhoto } from "./Avatar";
import { Icon } from "./Icon";

/**
 * Streaming-service style avatar wall: one grid of character faces, no labels.
 * Plain radio inputs, so arrow keys move between choices and the value posts with the form.
 * Names stay available to screen readers and as a hover tooltip.
 *
 * autoSave: tapping a face saves it right away (profile page), so every avatar on screen updates without
 * pressing Save. Onboarding leaves it off: the profile isn't finished yet, so the form saves everything at once.
 */
export function AvatarPicker({
  name,
  defaultValue,
  label,
  autoSave = false,
}: {
  name: string;
  defaultValue?: string;
  label: string;
  autoSave?: boolean;
}) {
  const initial = isAvatarId(defaultValue) ? defaultValue : AVATARS[0].id;
  const [status, setStatus] = useState<"idle" | "saved" | "error">("idle");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function choose(id: string) {
    if (!autoSave) return;
    setStatus("idle");
    startTransition(async () => {
      const result = await saveAvatar(id);
      if (result.ok) {
        setStatus("saved");
      } else {
        setStatus("error");
        setError(result.error);
      }
    });
  }

  return (
    // min-w-0: fieldsets otherwise grow to fit their content and can push the page sideways.
    <fieldset className="min-w-0">
      <div className="flex items-baseline justify-between gap-2">
        <legend className="label">{label}</legend>
        {autoSave && (
          <span role="status" className="mb-1.5 flex items-center gap-1 text-xs font-semibold">
            {pending ? (
              <span className="text-muted">Saving…</span>
            ) : status === "saved" ? (
              <span className="flex items-center gap-1 text-reel">
                <Icon name="check" className="size-3.5" /> Saved
              </span>
            ) : null}
          </span>
        )}
      </div>
      <div className="grid grid-cols-5 gap-2.5 pt-1 sm:gap-3">
        {AVATARS.map((a) => (
          <label key={a.id} className="cursor-pointer" title={`${a.character} · ${a.show}`}>
            <input
              type="radio"
              name={name}
              value={a.id}
              defaultChecked={a.id === initial}
              onChange={() => choose(a.id)}
              className="peer sr-only"
              aria-label={`${a.character} from ${a.show}`}
            />
            <span
              className="relative block aspect-square overflow-hidden rounded-full bg-coal-2 ring-2 ring-cream/10 transition duration-150
                hover:scale-105 hover:ring-cream/40
                peer-checked:scale-105 peer-checked:ring-[3px] peer-checked:ring-amber peer-checked:shadow-[0_0_24px_-2px_rgb(242_181_68/0.75)]
                peer-focus-visible:ring-[3px] peer-focus-visible:ring-cream"
            >
              <AvatarPhoto avatar={a} />
            </span>
          </label>
        ))}
      </div>
      {status === "error" && error && (
        <p role="alert" className="mt-2 text-sm font-medium text-[#ffb3b5]">{error}</p>
      )}
    </fieldset>
  );
}
