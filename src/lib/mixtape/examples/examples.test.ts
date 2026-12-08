import { test } from "node:test";
import assert from "node:assert/strict";
import { EXAMPLES, examplesForPrompt } from "./index.ts";

test("Paris, Texas example is complete and framed as asked", () => {
  const pt = EXAMPLES.find((e) => e.source === "Paris, Texas");
  assert.ok(pt);
  assert.equal(pt.songs.length, 47);
  const text = examplesForPrompt([pt]);
  assert.match(text, /made after watching the film Paris, Texas\. Study how she builds a vibe playlist/);
  assert.match(text, /Do not reuse these songs unless they truly fit the new show\./);
  assert.match(text, /"Life altering\."/);
  assert.match(text, /47\. Neil Young - Sugar Mountain/);
});

test("every example is well-formed", () => {
  for (const ex of EXAMPLES) {
    assert.ok(ex.source && ex.description && ex.pattern.length > 0, ex.source);
    assert.ok(ex.songs.length > 0, ex.source);
    for (const s of ex.songs) assert.ok(s.title.trim() && s.artist.trim(), `${ex.source}: ${JSON.stringify(s)}`);
  }
});
