import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/supabase/server";
import { Icon, type IconName } from "@/components/Icon";

const FEATURES: { icon: IconName; title: string; body: string }[] = [
  { icon: "ticket", title: "Private screenings", body: "Start a club and hand friends a ticket code." },
  { icon: "star", title: "Rate every episode", body: "Stars and short reviews, logged as you watch." },
  { icon: "film", title: "Spoiler shield", body: "Reviews stay dark until you've caught up." },
];

export default async function Landing() {
  const session = await getSession();
  if (session) redirect("/clubs");

  return (
    <main className="safe-top mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 pb-12">
      <div className="glow">
        <div className="marquee text-center">
          <p className="eyebrow flex items-center justify-center gap-2">
            <Icon name="tv" className="size-4" /> Tonight&apos;s feature
          </p>
          <h1 className="display animate-flicker mt-3 text-7xl text-cream">
            Episode
            <br />
            <span className="text-amber">Club</span>
          </h1>
          <p className="mx-auto mt-4 max-w-xs text-muted">
            A screening room for TV. Watch along with friends, rate episodes, and never get spoiled.
          </p>
        </div>
      </div>

      <ul className="mt-8 divide-y divide-cream/8 rounded-2xl bg-coal/80 ring-1 ring-cream/8">
        {FEATURES.map((f) => (
          <li key={f.title} className="flex items-start gap-4 px-5 py-4">
            <span className="mt-0.5 grid size-9 place-items-center rounded-lg bg-amber/10 text-amber ring-1 ring-amber/25">
              <Icon name={f.icon} />
            </span>
            <div>
              <p className="font-semibold text-cream">{f.title}</p>
              <p className="text-sm text-muted">{f.body}</p>
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-8 grid gap-3">
        <Link href="/signup" className="btn btn-primary w-full">
          <Icon name="ticket" /> Get your ticket
        </Link>
        <Link href="/login" className="btn btn-soft w-full">Already a member? Log in</Link>
      </div>
      <Link href="/about" className="mt-6 text-center text-sm text-muted underline underline-offset-4">About &amp; credits</Link>
    </main>
  );
}
