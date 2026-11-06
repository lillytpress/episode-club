export const AVATAR_EMOJIS = [
  "📺", "🍿", "🐱", "🐶", "🦊", "🐼", "🐸", "🐙",
  "🦄", "🐻", "🐰", "🦖", "👾", "🤖", "👻", "🌻",
  "🍩", "🧁", "🍓", "🥑", "🎧", "🌙", "⭐", "🧸",
] as const;

export const CLUB_EMOJIS = [
  "🍿", "📺", "🎬", "🛋️", "🥔", "🍕", "🌮", "🍩",
  "🫖", "🌙", "✨", "🎞️", "📼", "🦖", "👽", "🔮",
] as const;

export function isAllowedEmoji(list: readonly string[], value: unknown): value is string {
  return typeof value === "string" && list.includes(value);
}
