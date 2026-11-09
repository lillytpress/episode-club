/** A moody empty state: a line-art scene, a marquee title, one line of copy, and an optional action. */
export function EmptyState({
  scene,
  title,
  children,
  action,
  as: Heading = "p",
}: {
  scene: React.ReactNode;
  title: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
  as?: "p" | "h1" | "h2";
}) {
  return (
    <div className="card glow px-5 py-7 text-center">
      {scene}
      <Heading className="display mt-4 text-[2rem] text-balance">{title}</Heading>
      {children && <div className="mx-auto mt-1.5 max-w-xs text-[0.95rem] text-muted text-pretty">{children}</div>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
