import test from "node:test";
import assert from "node:assert/strict";
import { Reciter, numberToWords, sameWord, norm, spokenWords } from "../public/js/match.js";

const TEXT = "Once upon a morning the keeper Bartholomew walked down to the harbor and could not find his seventy-two boats";
const make = (text = TEXT) => {
  const keys = text.split(" ").map(norm);
  return new Reciter(keys, new Set([...keys, "would"]));
};
const final = (...alternatives) => ({ isFinal: true, alternatives });
const interim = (...alternatives) => ({ isFinal: false, alternatives });

test("numbers and punctuation are normalized", () => {
  assert.equal(numberToWords(5000), "five thousand");
  assert.deepEqual(spokenWords("2 boats, 5,000 men's 3rd"), ["two", "boats", "five", "thousand", "mens", "third"]);
});

test("word comparison is lenient on hearing, strict on real mistakes", () => {
  const vocab = new Set(["would", "could", "disciple", "disciples"]);
  assert.ok(sameWord("two", "to", vocab));
  assert.ok(sameWord("keepr", "keeper", vocab));
  assert.ok(sameWord("disciple", "disciples", vocab));
  assert.ok(!sameWord("would", "could", vocab));
  assert.ok(!sameWord("hat", "his", vocab));
});

test("any alternative can match", () => {
  const r = make();
  r.hear([final("wants a pawn", "once upon a")]);
  assert.equal(r.revealed, 3);
});

test("progress never goes back when interim text changes", () => {
  const r = make();
  r.hear([interim("once upon a")]);
  r.hear([interim("once up")]);
  assert.equal(r.revealed, 3);
});

test("two interim results follow on from each other", () => {
  const r = make();
  r.hear([interim("once upon"), interim("a morning")]);
  assert.equal(r.revealed, 4);
});

test("a wrong word stops the reveal and counts misses, then the right word continues", () => {
  const r = make();
  const results = [final("once upon the")];
  r.hear(results, 0);
  assert.deepEqual([r.revealed, r.misses], [2, 1]);
  results.push(final("the"));
  r.hear(results, 5000);
  assert.deepEqual([r.revealed, r.misses], [2, 2]);
  results.push(final("no a"));
  r.hear(results, 9000);
  assert.deepEqual([r.revealed, r.misses], [3, 0]);
});

test("one misheard word is stepped over once three words after it match", () => {
  const r = make();
  r.hear([final("once upon a morning the keeper bar fellow me walked down")]);
  assert.equal(r.revealed, 6);
  r.hear([final("x"), final("bar fellow me walked down to the")], 5000);
  assert.equal(r.revealed, 11);
  assert.deepEqual([...r.unclear], [6]);
});

test("a stray common word does not move the cursor", () => {
  const r = make("the cat sat and the dog ran");
  r.hear([final("the cat sat")], 0);
  r.hear([final("x"), interim("maybe and something")], 5000);
  assert.equal(r.revealed, 3);
});

test("Android's repeated finished results are not counted as misses", () => {
  const r = make();
  const results = [];
  for (const [i, t] of ["once", "once upon", "once upon", "once upon a morning"].entries()) {
    results.push(final(t));
    r.hear(results, i * 100);
  }
  assert.deepEqual([r.revealed, r.misses], [4, 0]);
});

test("tap and skip move on, and earlier speech is not matched again", () => {
  const r = make("the the the boat");
  r.hear([interim("the")]);
  r.accept(true);
  r.hear([interim("the")]);
  assert.equal(r.revealed, 2);
  r.accept(false);
  assert.deepEqual([...r.missed], [2]);
  r.hear([interim("the boat")]);
  assert.ok(r.done);
});

test("hyphenated and split words match", () => {
  const r = make();
  r.accept(true);
  r.revealed = r.base = 17;
  r.hear([final("72 boats")]);
  assert.ok(r.done);
  const c = make("he can not go");
  c.hear([final("he cannot go")]);
  assert.ok(c.done);
  const h = make("a hundred boats");
  h.hear([final("100 boats")]);
  assert.ok(h.done);
});
