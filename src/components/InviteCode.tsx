"use client";

import { useState } from "react";
import { Icon } from "./Icon";

/** The club's invite code, printed on a ticket stub. */
export function InviteCode({ code, clubName }: { code: string; clubName: string }) {
  const [copied, setCopied] = useState(false);

  async function share() {
    const url = `${window.location.origin}/join/${code}`;
    const text = `Join "${clubName}" on Episode Club 🎟️ Code: ${code}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: "Episode Club", text, url });
        return;
      } catch {
        /* user cancelled, fall through to copy */
      }
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked; the code is visible on screen anyway */
    }
  }

  return (
    <div className="space-y-3">
      <div className="ticket shadow-[0_18px_40px_-18px_rgb(0_0_0/0.9)]">
        <div className="flex-1 px-6 py-4">
          <p className="text-[0.65rem] font-bold tracking-[0.3em] text-seat-deep uppercase">Admit one · Invite code</p>
          <p
            className="font-display mt-1 text-5xl leading-none tracking-[0.18em] text-ink"
            aria-label={code.split("").join(" ")}
          >
            {code}
          </p>
          <p className="mt-1 line-clamp-1 text-xs font-semibold text-ink/70">{clubName}</p>
        </div>
        <div className="ticket-perf flex w-16 items-center justify-center">
          <span className="font-display -rotate-90 text-lg tracking-[0.2em] whitespace-nowrap text-seat">Admit 1</span>
        </div>
      </div>
      <button type="button" onClick={share} className="btn btn-soft w-full">
        {copied ? (
          <>
            <Icon name="check" className="size-5 text-reel" /> Copied
          </>
        ) : (
          <>
            <Icon name="share" /> Share invite
          </>
        )}
      </button>
    </div>
  );
}
