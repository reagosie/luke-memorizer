// Builds multiple-choice questions. No browser code here, so Node can test it.
import { norm } from "./match.js";
import { passageKey, verseKey } from "./progress.js";

export function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const excerpt = (words, count = 12) =>
  joinWords(words.slice(0, count)) + (words.length > count ? " …" : "");

/** Joins words into text. A word ending in a long dash has no space after it. */
export const joinWords = (words) =>
  words.reduce((text, w) => text + (text && !text.endsWith("—") ? " " : "") + w, "");

export function verseRange(p) {
  const end = p.endChapter === p.chapter ? p.endVerse : `${p.endChapter}:${p.endVerse}`;
  return `Luke ${p.chapter}:${p.startVerse}${p.startVerse === end ? "" : `–${end}`}`;
}

// The nearest entries to `index` whose label differs from the ones already used.
function nearby(list, index, label, used, count) {
  const seen = new Set(used);
  const found = [];
  const byDistance = list.map((x, i) => [Math.abs(i - index), x]).sort((a, b) => a[0] - b[0]);
  for (const [, x] of byDistance) {
    if (seen.has(label(x))) continue;
    seen.add(label(x));
    found.push(x);
    if (found.length === count) break;
  }
  return found;
}

const choices = (right, wrong) =>
  shuffle([{ text: right, correct: true }, ...wrong.map((text) => ({ text, correct: false }))]);

/** Which chapter is this passage in? */
export function chapterQuestion(passage, known) {
  return {
    key: passageKey(passage),
    ask: "Which chapter is this in?",
    prompt: passage.text,
    grid: true,
    options: Array.from({ length: known }, (_, i) => ({ text: String(i + 1), correct: i + 1 === passage.chapter })),
    answer: verseRange(passage),
    chapters: [passage.chapter],
  };
}

/** Which passage comes after passages[i]? */
export function nextPassageQuestion(passages, i) {
  const [here, next] = [passages[i], passages[i + 1]];
  const label = (p) => p.text;
  const wrong = nearby(passages, i + 1, label, [here.text, next.text], 5);
  return {
    key: passageKey(next),
    ask: "Which passage comes next?",
    prompt: here.text,
    options: choices(next.text, shuffle(wrong).slice(0, 3).map(label)),
    answer: `${next.text}, ${verseRange(next)}`,
    chapters: [here.chapter, next.chapter],
  };
}

/** Which verse comes after verses[i]? */
export function nextVerseQuestion(verses, i) {
  const [here, next] = [verses[i], verses[i + 1]];
  const label = (v) => excerpt(v.words);
  const wrong = shuffle(nearby(verses, i + 1, label, [label(here), label(next)], 6)).slice(0, 3);
  return {
    key: verseKey(next),
    ask: "What comes next?",
    prompt: here.text,
    options: choices(label(next), wrong.map(label)),
    answer: `Luke ${next.chapter}:${next.number}`,
    chapters: [here, next, ...wrong].map((v) => v.chapter),
  };
}

/** Which word is missing from verses[i]? */
export function missingWordQuestion(verses, i) {
  const verse = verses[i];
  const bare = (w) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
  const long = verse.words.map((w, at) => at).filter((at) => norm(verse.words[at]).length >= 4);
  const at = shuffle(long.length ? long : verse.words.map((w, n) => n))[0];
  const word = bare(verse.words[at]);

  const used = new Set([norm(word)]);
  const wrong = [];
  const around = verses.slice(Math.max(0, i - 4), i + 5).flatMap((v) => v.words);
  for (const w of shuffle(around)) {
    if (wrong.length === 3) break;
    if (norm(w).length < Math.min(4, norm(word).length) || used.has(norm(w))) continue;
    used.add(norm(w));
    wrong.push(bare(w));
  }
  const gap = verse.words.map((w, n) => (n === at ? w.replace(word, "_____") : w));
  return {
    key: verseKey(verse),
    ask: "Which word is missing?",
    prompt: joinWords(gap),
    options: choices(word, wrong),
    answer: `Luke ${verse.chapter}:${verse.number}`,
    chapters: [verse.chapter],
  };
}

/** Splits a list into even groups of at most `max`, keeping the order. */
export function evenGroups(list, max) {
  const count = Math.ceil(list.length / max);
  return Array.from({ length: count }, (_, g) =>
    list.slice(Math.round((g * list.length) / count), Math.round(((g + 1) * list.length) / count)));
}
