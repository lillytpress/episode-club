import { faceCrop, findAvatar, type Avatar as AvatarData } from "@/lib/avatars";

/** Character photo cropped to the face, filling its (round) parent. Decorative: callers label the control. */
export function AvatarPhoto({ avatar }: { avatar: AvatarData }) {
  const crop = faceCrop(avatar.face);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={avatar.image}
      alt=""
      loading="lazy"
      decoding="async"
      className="absolute max-w-none"
      style={{ width: crop.width, left: crop.left, top: crop.top, height: "auto" }}
    />
  );
}

/** Round character avatar. Falls back to the old emoji for profiles that haven't picked a character yet. */
export function Avatar({
  value,
  className = "size-10",
  emojiSize = "text-xl",
}: {
  value: string | null | undefined;
  className?: string;
  emojiSize?: string;
}) {
  const avatar = findAvatar(value);
  // Old profiles hold an emoji; an id that's no longer in the roster (looks like "girls-marnie") gets the default.
  const emoji = value && !/^[a-z0-9-]+$/.test(value) ? value : "📺";
  return (
    <span
      role={avatar ? "img" : undefined}
      aria-label={avatar ? `${avatar.character} from ${avatar.show}` : undefined}
      className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-coal-2 ring-1 ring-cream/15 ${className}`}
    >
      {avatar ? <AvatarPhoto avatar={avatar} /> : <span className={emojiSize} aria-hidden>{emoji}</span>}
    </span>
  );
}
