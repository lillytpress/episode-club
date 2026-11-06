/** Shared by browser forms and server actions so the rules always match. */
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 72; // Supabase/bcrypt ignores anything past 72 bytes

export function passwordProblem(password: string, confirm?: string): string | null {
  if (password.length < PASSWORD_MIN) return `Passwords need at least ${PASSWORD_MIN} characters.`;
  if (new TextEncoder().encode(password).length > PASSWORD_MAX) return "That password is too long (72 bytes max).";
  if (confirm !== undefined && password !== confirm) return "The two passwords don't match.";
  return null;
}

/** Friendly text for Supabase auth errors on password updates. */
export function passwordUpdateMessage(code: string | undefined, fallback: string): string {
  switch (code) {
    case "weak_password":
      return "Supabase says that password is too weak. Try a longer one with a mix of characters.";
    case "reauthentication_needed":
      return "For security, please use “Forgot password?” on the login page to set a new one.";
    default:
      return fallback;
  }
}
