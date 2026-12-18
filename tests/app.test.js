import test from "node:test";
import assert from "node:assert/strict";
import { dayKey, streak } from "../public/js/practice.js";
import { mastery, pickWeighted, updated, weight } from "../public/js/progress.js";
import { chapterQuestion, evenGroups, joinWords, missingWordQuestion, nextPassageQuestion, nextVerseQuestion } from "../public/js/questions.js";

const verses = Array.from({ length: 12 }, (_, i) => {
  const text = `Sailor number ${"abcdefghijkl"[i].repeat(5)} walked slowly homeward`;
  return { chapter: 1, number: i + 1, text, words: text.split(" ") };
});
const passages = Array.from({ length: 6 }, (_, i) =>
  ({ text: `Story ${i}`, chapter: 1 + (i >> 1), startVerse: i + 1, endChapter: 1 + (i >> 1), endVerse: i + 3, verses: [] }));

test("every question has one right answer and different options", () => {
  const all = [
    ...verses.slice(1).map((_, i) => nextVerseQuestion(verses, i)),
    ...verses.map((_, i) => missingWordQuestion(verses, i)),
    ...passages.slice(1).map((_, i) => nextPassageQuestion(passages, i)),
    ...passages.map((p) => chapterQuestion(p, 3)),
  ];
  for (const q of all) {
    assert.equal(q.options.filter((o) => o.correct).length, 1);
    assert.equal(new Set(q.options.map((o) => o.text)).size, q.options.length);
    assert.ok(q.options.length >= 3);
  }
});

test("strength grows once a day and falls after a miss", () => {
  const day = 86_400_000;
  let item = updated(null, true, 10 * day);
  item = updated(item, true, 10 * day + 1000);
  assert.equal(item.strength, 1);
  item = updated(item, true, 12 * day);
  assert.equal(item.strength, 2);
  assert.equal(updated(item, false, 13 * day).strength, 1);
});

test("missed entries come up more often", () => {
  const now = Date.now();
  const good = updated(null, true, now);
  const bad = updated(null, false, now);
  assert.ok(weight(bad, now) > weight(good, now));
  let picks = 0;
  for (let i = 0; i < 300; i++) picks += pickWeighted(["good", "bad"], (x) => x, 1, { good, bad }, now)[0] === "bad";
  assert.ok(picks > 220);
});

test("the streak counts days in a row and waits for today", () => {
  const now = new Date(2026, 2, 10, 0, 30); // just after midnight, two days after US clocks change
  const days = Object.fromEntries([1, 2, 3, 5].map((n) => [dayKey(new Date(2026, 2, 10 - n)), 600]));
  assert.equal(streak(days, now), 3);
  assert.equal(streak({ ...days, "2026-03-10": 59 }, now), 3);
  assert.equal(streak({ ...days, "2026-03-10": 60 }, now), 4);
  assert.equal(streak({ "2026-03-08": 600 }, now), 0);
});

test("mastery runs from 0 to 1", () => {
  const p = { ...passages[0], verses: verses.slice(0, 1) };
  assert.equal(mastery(p, {}), 0);
  assert.equal(mastery(p, { "p1:1": { strength: 3 }, "v1:1": { strength: 9 } }), 1);
});

test("groups keep every entry, and words rejoin around a long dash", () => {
  const groups = evenGroups([...Array(13).keys()], 6);
  assert.deepEqual(groups.flat(), [...Array(13).keys()]);
  assert.ok(groups.every((g) => g.length >= 4 && g.length <= 6));
  assert.equal(joinWords(["the", "boat—", "sank"]), "the boat—sank");
});
