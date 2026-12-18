import test from "node:test";
import assert from "node:assert/strict";

test("two open tabs do not erase each other's progress", async () => {
  const saved = new Map();
  globalThis.localStorage = { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, v) };
  // A different address makes Node load the file twice, as two tabs would.
  const older = await import("../public/js/progress.js?tab=1");
  const newer = await import("../public/js/progress.js?tab=2");
  newer.setKnownChapters(9);
  newer.record("v1:1", true);
  older.record("v1:2", true);
  const { known, items } = JSON.parse(saved.get("luke.progress.v1"));
  assert.equal(known, 9);
  assert.deepEqual(Object.keys(items), ["v1:1", "v1:2"]);
  assert.equal(older.knownChapters(), 9);
});
