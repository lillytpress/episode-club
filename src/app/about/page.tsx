import Image from "next/image";
import Link from "next/link";

export const metadata = { title: "About · Episode Club" };

export default function AboutPage() {
  return (
    <main className="mx-auto max-w-md px-5 py-10">
      <Link href="/" className="text-sm font-semibold text-cocoa-soft">← Episode Club</Link>

      <header className="tv mt-3 bg-lavender">
        <div className="tv-screen text-center">
          <p className="text-5xl">📺</p>
          <h1 className="mt-2 font-display text-3xl font-semibold">About Episode Club</h1>
          <p className="mt-2 text-cocoa-soft">
            A cozy book club for TV shows. Watch along with friends, rate episodes, and keep spoilers safely tucked away.
          </p>
        </div>
        <div className="tv-knobs" aria-hidden><span /><span /></div>
      </header>

      <section className="card mt-6 text-center" aria-labelledby="tmdb-heading">
        <h2 id="tmdb-heading" className="font-display text-lg">Show data</h2>
        <a href="https://www.themoviedb.org/" target="_blank" rel="noopener noreferrer" className="mx-auto mt-3 block w-40">
          <Image src="/tmdb-logo.svg" alt="The Movie Database (TMDB)" width={273} height={36} className="h-auto w-full" />
        </a>
        <p className="mt-4 text-sm text-cocoa">
          This product uses the TMDB API but is not endorsed or certified by TMDB.
        </p>
      </section>
    </main>
  );
}
