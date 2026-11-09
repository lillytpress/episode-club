"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "./Icon";
import { Avatar } from "./Avatar";

const TABS: { href: string; label: string; icon: IconName; match: (p: string) => boolean }[] = [
  { href: "/home", label: "Home", icon: "home", match: (p) => p.startsWith("/home") },
  {
    href: "/clubs",
    label: "Clubs",
    icon: "users",
    match: (p) => p.startsWith("/clubs") || p.startsWith("/shows") || p.startsWith("/join"),
  },
  { href: "/profile", label: "Me", icon: "user", match: (p) => p.startsWith("/profile") },
];

/** avatar: the signed-in user's avatar value, shown on the "Me" tab. */
export function BottomNav({ avatar }: { avatar?: string }) {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-cream/10 bg-ink/85 backdrop-blur-md"
      style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
    >
      <ul className="mx-auto flex max-w-md justify-around px-4 py-2">
        {TABS.map((tab) => {
          const active = tab.match(pathname);
          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={`relative flex min-w-16 flex-col items-center gap-1 rounded-xl px-3 py-1.5 text-[0.7rem] font-semibold tracking-[0.15em] uppercase transition ${
                  active ? "text-amber" : "text-muted hover:text-cream"
                }`}
              >
                {active && (
                  <span
                    className="absolute -top-2 left-1/2 h-0.5 w-8 -translate-x-1/2 rounded-full bg-amber shadow-[0_0_12px_2px_rgb(242_181_68/0.6)]"
                    aria-hidden
                  />
                )}
                {tab.href === "/profile" && avatar ? (
                  <Avatar
                    value={avatar}
                    className={`size-7 ${active ? "ring-2 ring-amber" : "ring-1 ring-cream/30"}`}
                  />
                ) : (
                  <Icon name={tab.icon} className="size-6" />
                )}
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
