import Link from "next/link";
import { Icon, type IconName } from "@/components/Icon";

export function AuthShell({
  icon,
  eyebrow,
  title,
  subtitle,
  children,
  footer,
}: {
  icon: IconName;
  eyebrow: string;
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <main className="safe-top mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 pb-10">
      <Link href="/" className="display mb-6 flex items-center justify-center gap-2 text-2xl text-cream">
        <Icon name="tv" className="size-6 text-amber" /> Episode <span className="text-amber">Club</span>
      </Link>
      <div className="glow">
        <div className="marquee">
          <div className="text-center">
            <span className="mx-auto grid size-12 place-items-center rounded-full bg-amber/10 text-amber ring-1 ring-amber/30">
              <Icon name={icon} className="size-6" />
            </span>
            <p className="eyebrow mt-4">{eyebrow}</p>
            <h1 className="display mt-1 text-5xl">{title}</h1>
            <p className="mx-auto mt-2 mb-6 max-w-xs text-sm text-muted">{subtitle}</p>
          </div>
          {children}
        </div>
      </div>
      {footer && <div className="mt-6 text-center text-sm text-muted">{footer}</div>}
    </main>
  );
}
