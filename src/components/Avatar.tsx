import { resolveAvatar } from "@/lib/avatars";
import { AvatarArt } from "./AvatarArt";

/**
 * Round illustrated avatar. Any stored value works: old character ids and emojis map to an illustrated one.
 */
export function Avatar({
  value,
  className = "size-10",
}: {
  value: string | null | undefined;
  className?: string;
}) {
  const avatar = resolveAvatar(value);
  return (
    <span
      role="img"
      aria-label={`${avatar.label} avatar`}
      className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-coal-2 ring-1 ring-cream/15 ${className}`}
    >
      <AvatarArt id={avatar.id} />
    </span>
  );
}
