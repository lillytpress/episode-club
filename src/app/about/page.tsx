import Image from "next/image";
import { BackLink } from "@/components/SectionHeader";
import { Icon } from "@/components/Icon";

export const metadata = { title: "About · Episode Club" };

export default function AboutPage() {
  return (
    <main className="safe-top mx-auto max-w-md px-5 pb-10">
      <BackLink href="/">Episode Club</BackLink>

      <header className="glow mt-4">
        <div className="marquee text-center">
          <Icon name="tv" className="mx-auto size-10 text-amber" />
          <p className="eyebrow mt-3">The program</p>
          <h1 className="display mt-1 text-5xl">About Episode Club</h1>
          <p className="mt-3 text-muted">
            A screening club for TV shows. Watch along with friends, rate episodes, and keep spoilers safely in the dark.
          </p>
        </div>
      </header>

      <section className="card mt-6 text-center" aria-labelledby="tmdb-heading">
        <h2 id="tmdb-heading" className="eyebrow">Show data</h2>
        {/* Light plate so TMDB's logo keeps its official colors on the dark theme */}
        <a
          href="https://www.themoviedb.org/"
          target="_blank"
          rel="noopener noreferrer"
          className="mx-auto mt-4 block w-48 rounded-lg bg-[#0d253f] px-4 py-3 ring-1 ring-cream/10"
        >
          <Image src="/tmdb-logo.svg" alt="The Movie Database (TMDB)" width={273} height={36} className="h-auto w-full" />
        </a>
        <p className="mt-4 text-sm text-muted">This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
      </section>

      <section className="card mt-4 text-center" aria-labelledby="tvmaze-heading">
        <h2 id="tvmaze-heading" className="eyebrow">Character avatars</h2>
        <p className="mt-3 text-sm text-muted">
          Character photos and cast data from{" "}
          <a href="https://www.tvmaze.com/" target="_blank" rel="noopener noreferrer" className="link">TVmaze</a>, used under{" "}
          <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer" className="link">CC BY-SA</a>.
        </p>
      </section>
    </main>
  );
}
