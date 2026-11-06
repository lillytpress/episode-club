"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/clubs", label: "Clubs", emoji: "📺", match: (p: string) => p.startsWith("/clubs") },
  { href: "/join", label: "Join", emoji: "🎟️", match: (p: string) => p.startsWith("/join") },
  { href: "/profile", label: "Me", emoji: "🧸", match: (p: string) => p.startsWith("/profile") },
];

export function BottomNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-cocoa/5 bg-white/90 backdrop-blur-md"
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
                className={`flex min-w-16 flex-col items-center rounded-2xl px-3 py-1.5 font-display text-xs transition ${
                  active ? "bg-butter text-cocoa" : "text-cocoa-soft"
                }`}
              >
                <span className={`text-2xl transition ${active ? "scale-110" : ""}`}>{tab.emoji}</span>
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
