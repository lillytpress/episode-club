export function FormError({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-2xl bg-rose/70 px-4 py-3 text-sm font-semibold text-berry">
      😿 {message}
    </p>
  );
}
