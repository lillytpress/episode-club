// Shared by the delete-account server action and its confirm sheet. No imports, so it's unit-testable.

/** The word the person types to confirm deleting their account. */
export const DELETE_CONFIRM_WORD = "DELETE";

export function isDeleteConfirmed(typed: string): boolean {
  return typed.trim().toUpperCase() === DELETE_CONFIRM_WORD;
}

type Member = { user_id: string; joined_at: string; name: string | null };

export type HostedClubPlan = {
  id: string;
  name: string;
  emoji: string;
  /** Who becomes host, or null when the club is deleted (nobody else in it). */
  nextHost: string | null;
};

/**
 * What delete_account (migration 0012) will do to each club this person hosts: hand it to the
 * member who joined earliest, or delete it if they're alone. Mirrors the SQL's ordering.
 */
export function planHostedClubs(
  userId: string,
  clubs: { id: string; name: string; emoji: string; members: Member[] }[],
): HostedClubPlan[] {
  return clubs.map((club) => {
    const next = club.members
      .filter((m) => m.user_id !== userId)
      .sort((a, b) => a.joined_at.localeCompare(b.joined_at) || a.user_id.localeCompare(b.user_id))[0];
    return { id: club.id, name: club.name, emoji: club.emoji, nextHost: next ? (next.name ?? "a member") : null };
  });
}
