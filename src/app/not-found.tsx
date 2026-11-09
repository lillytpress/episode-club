import Link from "next/link";
import { EmptyState } from "@/components/EmptyState";
import { StaticTvScene } from "@/components/Scenes";

export default function NotFound() {
  return (
    <main className="safe-top mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 pb-12">
      <EmptyState
        as="h1"
        scene={<StaticTvScene />}
        title="No signal"
        action={
          <Link href="/" className="btn btn-soft w-full">
            Back to the lobby
          </Link>
        }
      >
        This reel is missing. The page may have moved, or the link is wrong.
      </EmptyState>
    </main>
  );
}
