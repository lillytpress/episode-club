import Link from "next/link";
import { Icon } from "./Icon";
import { JoinForm } from "./JoinForm";
import { FormError } from "./FormError";

export type Invite =
  | { kind: "valid"; code: string; name: string; emoji: string; members: number }
  | { kind: "invalid"; code: string };

/**
 * Bottom of the Clubs tab: join with a ticket code, or start a new club, side by side.
 * Invite links (/join/CODE) land here with the code pre-filled and the club named.
 */
export function BoxOffice({ invite, focus = false }: { invite: Invite | null; focus?: boolean }) {
  return (
    <section id="box-office" aria-labelledby="box-office-title" className="card glow mt-10 scroll-mt-6 p-4">
      <p id="box-office-title" className="eyebrow flex items-center gap-2">
        <Icon name="ticket" className="size-4" /> Box office
        <span className="h-px w-8 bg-reel/60" aria-hidden />
      </p>

      {invite?.kind === "valid" && (
        <p role="status" className="mt-3 rounded-xl bg-amber/10 px-3 py-2.5 text-sm text-cream/90 ring-1 ring-amber/35">
          <span className="mr-1">{invite.emoji}</span> You&apos;re invited to{" "}
          <span className="font-semibold text-amber">{invite.name}</span>
          <span className="text-muted">
            {" "}
            · {invite.members} {invite.members === 1 ? "member" : "members"}
          </span>
        </p>
      )}

      {invite?.kind === "invalid" && (
        <div className="mt-3">
          <FormError message="That invite doesn't match a club. Double-check the code, or ask your friend for a fresh one." />
        </div>
      )}

      <div className="mt-3 grid grid-cols-2 gap-3">
        <div className="flex min-w-0 flex-col rounded-xl bg-ink/60 p-3 ring-1 ring-cream/8">
          <h2 className="display text-xl">Join with a ticket code</h2>
          <p className="mt-1 mb-3 text-xs text-muted">Got a code from a friend? Hand it over.</p>
          <div className="mt-auto">
            <JoinForm
              compact
              defaultCode={invite?.code}
              submitLabel="Take my seat"
              focus={focus}
              reveal={!!invite || focus}
            />
          </div>
        </div>

        <div className="flex min-w-0 flex-col rounded-xl bg-ink/60 p-3 ring-1 ring-cream/8">
          <h2 className="display text-xl">Start a new club</h2>
          <p className="mt-1 mb-3 text-xs text-muted">Name it, pick an emoji, and hand out tickets.</p>
          <div className="mt-auto grid h-12 place-items-center text-3xl drop-shadow-[0_0_12px_rgb(242_181_68/0.45)]" aria-hidden>
            🍿
          </div>
          <Link href="/clubs/new" className="btn btn-soft mt-3 min-h-11 w-full px-3 text-sm">
            <Icon name="plus" className="size-4" /> New club
          </Link>
        </div>
      </div>
    </section>
  );
}
