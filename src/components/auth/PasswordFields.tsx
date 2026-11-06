import { PASSWORD_MIN } from "@/lib/password";

/** "password" + "password_confirm" inputs, read by the profile/password server actions. */
export function PasswordFields({ label = "Password" }: { label?: string }) {
  return (
    <div className="space-y-3">
      <div>
        <label htmlFor="password" className="label">{label}</label>
        <input
          id="password"
          name="password"
          type="password"
          required
          minLength={PASSWORD_MIN}
          maxLength={72}
          autoComplete="new-password"
          className="input"
          aria-describedby="password-hint"
        />
        <p id="password-hint" className="mt-1 text-sm text-cocoa-soft">At least {PASSWORD_MIN} characters. You&apos;ll use it to log in.</p>
      </div>
      <div>
        <label htmlFor="password_confirm" className="label">Type it again</label>
        <input
          id="password_confirm"
          name="password_confirm"
          type="password"
          required
          minLength={PASSWORD_MIN}
          maxLength={72}
          autoComplete="new-password"
          className="input"
        />
      </div>
    </div>
  );
}
