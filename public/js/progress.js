// Remembers, on this device only, which verses and passages were missed and when.

const STORE = "luke.progress.v1";
const DAY = 86_400_000;
export const MASTERED = 3; // right on three different days

let state = { known: 8, items: {} };

function refresh() {
  try {
    state = { known: 8, items: {}, ...JSON.parse(localStorage.getItem(STORE) ?? "{}") };
  } catch { /* storage is blocked or damaged: keep what this page has */ }
}
refresh();
globalThis.addEventListener?.("storage", refresh); // another tab saved something
globalThis.addEventListener?.("pageshow", refresh); // the Back button can show an old copy of a page

function change(edit) {
  refresh(); // another tab may have saved, and its changes must not be lost
  edit(state);
  try {
    localStorage.setItem(STORE, JSON.stringify(state));
  } catch { /* storage is full or blocked: carry on without saving */ }
}

/** How many chapters are memorized: 1 up to this number. */
export const knownChapters = () => state.known;
export const setKnownChapters = (n) => change((s) => { s.known = n; });

export const verseKey = (v) => `v${v.chapter}:${v.number}`;
export const passageKey = (p) => `p${p.chapter}:${p.startVerse}`;

/** Result after one answer. Strength grows at most once a day, so it measures lasting memory. */
export function updated(item, correct, now) {
  const old = item ?? { strength: 0, missRate: 0, last: 0 };
  const newDay = new Date(old.last).toDateString() !== new Date(now).toDateString();
  return {
    strength: correct ? old.strength + (old.strength === 0 || newDay ? 1 : 0) : Math.floor(old.strength / 2),
    missRate: old.missRate * 0.6 + (correct ? 0 : 0.4),
    last: now,
    wrongLast: !correct,
  };
}

export const record = (key, correct) =>
  change(({ items }) => { items[key] = updated(items[key], correct, Date.now()); });

/** Higher means it should come up sooner: often missed, not seen lately, or still weak. */
export function weight(item, now) {
  if (!item) return 4;
  let age = Math.min(0.2 + (now - item.last) / DAY, 10);
  if (item.wrongLast) age = Math.max(age, 3);
  return ((1 + 6 * item.missRate) * age) / (1 + item.strength);
}

/** Picks up to `count` different entries at random, favoring high weights. */
export function pickWeighted(entries, keyOf, count, items = state.items, now = Date.now()) {
  return entries
    .map((entry) => ({ entry, rank: Math.random() ** (1 / weight(items[keyOf(entry)], now)) }))
    .sort((a, b) => b.rank - a.rank)
    .slice(0, count)
    .map((x) => x.entry);
}

/** How well a passage is known, from 0 to 1. */
export function mastery(passage, items = state.items) {
  const keys = [passageKey(passage), ...passage.verses.map(verseKey)];
  const points = keys.map((k) => Math.min(items[k]?.strength ?? 0, MASTERED) / MASTERED);
  return points.reduce((a, b) => a + b, 0) / keys.length;
}
