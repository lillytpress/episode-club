import { Icon } from "./Icon";

export function FormError({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="flex items-start gap-2.5 rounded-xl bg-seat/15 px-4 py-3 text-sm font-medium text-[#ffb3b5] ring-1 ring-seat-bright/40"
    >
      <Icon name="alert" className="mt-px size-4 text-seat-bright" />
      {message}
    </p>
  );
}

export function Notice({ children }: { children: React.ReactNode }) {
  return (
    <p
      role="status"
      className="flex items-center justify-center gap-2 rounded-xl bg-reel/12 px-4 py-3 text-center text-sm font-semibold text-reel ring-1 ring-reel/35"
    >
      {children}
    </p>
  );
}
