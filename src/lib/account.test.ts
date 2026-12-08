import { test } from "node:test";
import assert from "node:assert/strict";
import { isDeleteConfirmed, planHostedClubs } from "./account.ts";

test("confirm word is forgiving about case and spaces, strict about the word", () => {
  assert.ok(isDeleteConfirmed("DELETE"));
  assert.ok(isDeleteConfirmed(" delete "));
  assert.ok(!isDeleteConfirmed("delet"));
  assert.ok(!isDeleteConfirmed(""));
});

test("hosted clubs go to the earliest-joined other member, or are deleted if you're alone", () => {
  const plans = planHostedClubs("me", [
    {
      id: "c1",
      name: "Sunday Night Club",
      emoji: "🍿",
      members: [
        { user_id: "me", joined_at: "2026-01-01T00:00:00Z", name: "Lilly" },
        { user_id: "late", joined_at: "2026-03-01T00:00:00Z", name: "Sam" },
        { user_id: "early", joined_at: "2026-02-01T00:00:00Z", name: "Jackson" },
      ],
    },
    { id: "c2", name: "Solo", emoji: "📺", members: [{ user_id: "me", joined_at: "2026-01-01T00:00:00Z", name: "Lilly" }] },
  ]);
  assert.deepEqual(
    plans.map((p) => [p.id, p.nextHost]),
    [
      ["c1", "Jackson"],
      ["c2", null],
    ],
  );
});
