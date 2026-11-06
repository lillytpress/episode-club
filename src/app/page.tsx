import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/supabase/server";

export default async function Landing() {
  const session = await getSession();
  if (session) redirect("/clubs");

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-10">
      <div className="mx-auto mb-[-6px] flex w-24 justify-between" aria-hidden>
        <span className="block h-12 w-1.5 origin-bottom -rotate-[25deg] rounded-full bg-cocoa/40" />
        <span className="block h-12 w-1.5 origin-bottom rotate-[25deg] rounded-full bg-cocoa/40" />
      </div>
      <div className="tv bg-peach">
        <div className="tv-screen text-center">
          <p className="text-6xl animate-wiggle">📺</p>
          <h1 className="mt-3 font-display text-4xl font-semibold">Episode Club</h1>
          <p className="mt-2 text-lg text-cocoa-soft">
            A cozy book club for TV. Watch along with friends, rate episodes, and never get spoiled.
          </p>
        </div>
        <div className="tv-knobs" aria-hidden><span /><span /></div>
      </div>

      <ul className="mt-8 space-y-3 text-base">
        <li className="card flex items-center gap-3 py-4"><span className="text-2xl">🛋️</span> Start a club, invite friends with a code</li>
        <li className="card flex items-center gap-3 py-4"><span className="text-2xl">⭐</span> Log episodes with stars &amp; little reviews</li>
        <li className="card flex items-center gap-3 py-4"><span className="text-2xl">🙈</span> Spoiler shield keeps reviews hidden until you catch up</li>
      </ul>

      <div className="mt-8 grid gap-3">
        <Link href="/signup" className="btn btn-primary w-full">Create an account ✨</Link>
        <Link href="/login" className="btn btn-soft w-full">I already have an account · Log in</Link>
      </div>
      <Link href="/about" className="mt-6 text-center text-sm text-cocoa-soft underline">About &amp; credits</Link>
    </main>
  );
}
