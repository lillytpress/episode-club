/** Only allow same-site relative paths as post-login destinations (blocks open redirects). */
export function safeNext(value: string | null | undefined, fallback = "/clubs"): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  return value;
}
