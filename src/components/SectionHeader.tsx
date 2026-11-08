import Link from "next/link";
import type { IconName } from "./Icon";
import { Icon } from "./Icon";

/** Marquee-style section header: "NOW SHOWING" eyebrow over a big condensed title. */
export function SectionHeader({
  eyebrow,
  title,
  icon,
  action,
  as: Tag = "h2",
}: {
  eyebrow: string;
  title: React.ReactNode;
  icon?: IconName;
  action?: React.ReactNode;
  as?: "h1" | "h2";
}) {
  return (
    <div className="mb-4 flex items-end justify-between gap-3">
      <div className="min-w-0">
        <p className="eyebrow flex items-center gap-2">
          {icon && <Icon name={icon} className="size-4" />}
          {eyebrow}
          <span className="h-px w-8 bg-reel/60" aria-hidden />
        </p>
        <Tag className={`display mt-1 ${Tag === "h1" ? "text-5xl" : "text-3xl"}`}>{title}</Tag>
      </div>
      {action}
    </div>
  );
}

export function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted transition hover:text-cream"
    >
      <Icon name="arrowLeft" className="size-4" />
      {children}
    </Link>
  );
}
