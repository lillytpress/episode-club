"use client";

import { useActionState, useEffect, useRef } from "react";
import { joinClub } from "@/lib/actions/clubs";
import { FormError } from "./FormError";
import { SubmitButton } from "./SubmitButton";

/**
 * Ticket-code form. `code` hides the input (the code is already known); `defaultCode` pre-fills it (invite links).
 * `compact` fits a half-width column. `focus` puts the cursor in the field; `reveal` scrolls the form into view.
 */
export function JoinForm({
  code,
  defaultCode,
  submitLabel = "Join club",
  compact = false,
  focus = false,
  reveal = false,
}: {
  code?: string;
  defaultCode?: string;
  submitLabel?: React.ReactNode;
  compact?: boolean;
  focus?: boolean;
  reveal?: boolean;
}) {
  const [state, action] = useActionState(joinClub, undefined);
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (reveal) formRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
    if (focus) inputRef.current?.focus({ preventScroll: reveal });
  }, [focus, reveal]);

  return (
    <form ref={formRef} action={action} className={compact ? "space-y-3" : "space-y-4"}>
      {code ? (
        <input type="hidden" name="code" value={code} />
      ) : (
        <div>
          <label htmlFor="code" className={compact ? "sr-only" : "label"}>Ticket code</label>
          <input
            ref={inputRef}
            id="code"
            name="code"
            required
            maxLength={8}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            placeholder="K7PQ2M"
            defaultValue={defaultCode}
            className={`input text-center font-display uppercase placeholder:text-muted/30 ${
              compact ? "h-12 px-2 text-[1.6rem] tracking-[0.14em]" : "h-16 text-4xl tracking-[0.3em]"
            }`}
          />
        </div>
      )}
      <FormError message={state?.error} />
      <SubmitButton pendingText="Taking your seat…" className={compact ? "btn btn-primary min-h-11 w-full px-3 text-sm" : undefined}>
        {submitLabel}
      </SubmitButton>
    </form>
  );
}
