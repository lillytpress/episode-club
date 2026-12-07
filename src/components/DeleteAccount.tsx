"use client";

import { useState, useTransition } from "react";
import { deleteAccount } from "@/lib/actions/profile";
import { DELETE_CONFIRM_WORD, isDeleteConfirmed, type HostedClubPlan } from "@/lib/account";
import { BottomSheet } from "./BottomSheet";
import { FormError } from "./FormError";
import { Icon } from "./Icon";

/** "Delete account" on the Me page: a confirm sheet that spells out what happens, then deletes. */
export function DeleteAccount({ hostedClubs }: { hostedClubs: HostedClubPlan[] }) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const confirmed = isDeleteConfirmed(typed);

  function close() {
    if (pending) return;
    setOpen(false);
    setTyped("");
    setError(null);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!confirmed) return;
    setError(null);
    startTransition(async () => {
      // On success the action redirects to the login page, so only failures come back.
      const result = await deleteAccount(typed);
      if (result && !result.ok) setError(result.error);
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-sm text-muted underline underline-offset-4 transition hover:text-seat-bright"
      >
        Delete account
      </button>

      <BottomSheet open={open} onClose={close} labelledBy="delete-account-title">
        <p className="eyebrow text-seat-bright">The final curtain</p>
        <h2 id="delete-account-title" className="display mt-1 text-3xl text-balance">
          Delete your account for good?
        </h2>

        <ul className="mt-4 space-y-2.5 text-sm text-cream/85">
          <li className="flex gap-2.5">
            <Icon name="alert" className="mt-0.5 size-4 shrink-0 text-seat-bright" />
            Your episode logs, ratings and reviews are deleted, and you leave every club. This can&apos;t be undone.
          </li>
          <li className="flex gap-2.5">
            <Icon name="film" className="mt-0.5 size-4 shrink-0 text-muted" />
            Shows you added stay on your clubs&apos; lists, credited to &ldquo;a former member&rdquo;.
          </li>
          {hostedClubs.map((c) => (
            <li key={c.id} className="flex gap-2.5">
              <Icon name="crown" className="mt-0.5 size-4 shrink-0 text-amber" />
              <span>
                {c.emoji} <span className="font-semibold text-cream">{c.name}</span>{" "}
                {c.nextHost ? (
                  <>
                    gets a new host: <span className="font-semibold text-cream">{c.nextHost}</span>.
                  </>
                ) : (
                  <>is deleted, since you&apos;re its only member.</>
                )}
              </span>
            </li>
          ))}
        </ul>

        <form onSubmit={submit} className="mt-6">
          <label htmlFor="delete-confirm" className="label">
            Type {DELETE_CONFIRM_WORD} to confirm
          </label>
          <input
            id="delete-confirm"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            className="input"
            placeholder={DELETE_CONFIRM_WORD}
          />
          {error && (
            <div className="mt-4">
              <FormError message={error} />
            </div>
          )}
          <div className="mt-6 flex gap-3">
            <button type="button" onClick={close} disabled={pending} className="btn btn-soft flex-1">
              Keep it
            </button>
            <button
              type="submit"
              disabled={!confirmed || pending}
              className="btn btn-primary flex-[2] disabled:opacity-40"
            >
              {pending ? "Deleting…" : "Delete my account"}
            </button>
          </div>
        </form>
      </BottomSheet>
    </>
  );
}
