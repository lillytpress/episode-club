"use client";

import { useState } from "react";

export function InviteCode({ code, clubName }: { code: string; clubName: string }) {
  const [copied, setCopied] = useState(false);

  async function share() {
    const url = `${window.location.origin}/join/${code}`;
    const text = `Join "${clubName}" on Episode Club 📺 Code: ${code}`;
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
    <div className="rounded-3xl bg-lavender/70 p-4 text-center">
      <p className="font-display text-sm text-cocoa-soft">Invite code</p>
      <p className="my-1 font-display text-4xl font-semibold tracking-[0.3em] text-cocoa" aria-label={code.split("").join(" ")}>
        {code}
      </p>
      <button type="button" onClick={share} className="btn btn-soft mt-2 w-full">
        {copied ? "Copied! ✨" : "Share invite 💌"}
      </button>
    </div>
  );
}
