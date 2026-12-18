// Counts practice time per day on this device, and the streak of days practiced.

const STORE = "luke.practice.v1";
const IDLE = 60_000; // stop counting after a minute with no sign of the user
export const DAY_COUNTS = 60; // seconds of practice that make a day count for the streak

function load() {
  try {
    return { goal: 15, days: {}, ...JSON.parse(localStorage.getItem(STORE) ?? "{}") };
  } catch {
    return { goal: 15, days: {} }; // storage is blocked or damaged
  }
}

function change(edit) {
  const state = load(); // read again each time, because another tab may have saved
  edit(state);
  try {
    localStorage.setItem(STORE, JSON.stringify(state));
  } catch { /* storage is full or blocked: carry on without saving */ }
}

/** The date in the user's own time zone, such as "2026-12-18". */
export const dayKey = (date) =>
  [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((n) => String(n).padStart(2, "0")).join("-");

const daysBefore = (date, n) => new Date(date.getFullYear(), date.getMonth(), date.getDate() - n);

/** Days practiced in a row. Today only adds to it, so it is not lost until the day is over. */
export function streak(days, now) {
  const counts = (n) => (days[dayKey(daysBefore(now, n))] ?? 0) >= DAY_COUNTS;
  let length = counts(0) ? 1 : 0;
  for (let n = 1; counts(n); n++) length++;
  return length;
}

export function summary(now = new Date()) {
  const { goal, days } = load();
  return {
    goal,
    minutes: Math.floor((days[dayKey(now)] ?? 0) / 60),
    streak: streak(days, now),
    week: [6, 5, 4, 3, 2, 1, 0].map((n) => {
      const date = daysBefore(now, n);
      const seconds = days[dayKey(date)] ?? 0;
      return { date, minutes: Math.floor(seconds / 60), counts: seconds >= DAY_COUNTS, full: seconds >= goal * 60 };
    }),
  };
}

/** Was the given date practiced long enough to count? */
export function practicedOn() {
  const { days } = load();
  return (date) => (days[dayKey(date)] ?? 0) >= DAY_COUNTS;
}

export const setGoal = (minutes) => change((state) => { state.goal = minutes; });

let lastActive = 0;
/** Call when the user does something, or while speech is being heard or read aloud. */
export const noteActivity = () => { lastActive = Date.now(); };

/** Counts time while the page is visible and in use. onSave() runs after each save. */
export function startCounting(onSave) {
  for (const type of ["pointerdown", "pointermove", "keydown", "scroll", "input"]) {
    addEventListener(type, noteActivity, { passive: true, capture: true });
  }
  noteActivity();
  let unsaved = 0;
  let last = Date.now();

  const save = () => {
    const seconds = Math.floor(unsaved);
    if (!seconds) return;
    unsaved -= seconds;
    const key = dayKey(new Date());
    change((state) => { state.days[key] = (state.days[key] ?? 0) + seconds; });
    onSave();
  };
  setInterval(() => {
    const now = Date.now();
    // After the computer sleeps, one step can be hours long. Count two seconds at most.
    if (!document.hidden && now - lastActive < IDLE) unsaved += Math.min(now - last, 2000) / 1000;
    last = now;
    if (unsaved >= 5) save();
  }, 1000);
  addEventListener("pagehide", save);
  document.addEventListener("visibilitychange", () => document.hidden && save());
}
