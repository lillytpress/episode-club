export function AuthShell({
  emoji,
  title,
  subtitle,
  frame = "bg-mint",
  children,
  footer,
}: {
  emoji: string;
  title: string;
  subtitle: string;
  frame?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-10">
      <div className={`tv ${frame}`}>
        <div className="tv-screen">
          <p className="text-center text-5xl">{emoji}</p>
          <h1 className="mt-2 text-center font-display text-3xl font-semibold">{title}</h1>
          <p className="mt-1 mb-5 text-center text-cocoa-soft">{subtitle}</p>
          {children}
        </div>
        <div className="tv-knobs" aria-hidden><span /><span /></div>
      </div>
      {footer && <div className="mt-6 text-center text-cocoa-soft">{footer}</div>}
    </main>
  );
}
