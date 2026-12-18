// The word-by-word exercise behind Recite, First letters and Fill in the blanks.
import { Reciter, norm, sameWord } from "./match.js";
import { record, verseKey } from "./progress.js";
import { Listener } from "./speech.js";
import { button, el, reportView } from "./ui.js";

const firstLetter = (word) => word.replace(/([\p{L}\p{N}])[\p{L}\p{N}’'-]*/gu, "$1");

/**
 * verses: what to recite. hidden(i): is word i hidden at the start?
 * letters: show first letters as cues. modes: any of "speak", "type", "tap"; the first is used.
 * onMic(): runs just before the microphone turns on.
 * onDone({ missed }): missed holds the verses with a skipped or wrong word.
 * Returns listen() and stop() for the microphone, and status(text) to show a message.
 */
export function runWords(main, { verses, hidden = () => true, letters = false, modes, vocabulary, onMic, onDone }) {
  const tokens = verses.flatMap((verse) =>
    verse.words.map((text, i) => ({ text, verse, first: i === 0, last: i === verse.words.length - 1 })));
  const keys = tokens.map((t) => norm(t.text));
  const isHidden = tokens.map((_, i) => hidden(i));
  const reciter = new Reciter(keys, vocabulary);
  const missedVerses = [];
  let settled = 0; // words before this index have had their verse saved
  let finished = false;
  let confirmed = false; // in Tap mode, the user tapped "Finish"
  // In Tap mode, wait after the last word, so "I had that wrong" still works for it.
  const ended = () => reciter.done && (mode !== "tap" || confirmed);

  // ── Text. Word spans are made once and then changed one by one: rebuilding the
  // box on each word would reset its scroll position.
  const spans = tokens.map(() => el("span"));
  const numbers = new Map();
  const box = el("div", { class: "text-box", "aria-label": "Text" });
  tokens.forEach((t, i) => {
    if (t.first) {
      const number = el("sup", { class: "num" }, String(t.verse.number));
      numbers.set(i, number);
      box.append(number);
    }
    box.append(spans[i]);
    // Without a real space between words, the line would never wrap.
    if (!t.text.endsWith("—") || t.last) box.append(" ");
  });

  function paint(i) {
    if (i >= tokens.length) return;
    const span = spans[i];
    const here = i === reciter.revealed;
    if (i < reciter.revealed || !isHidden[i]) {
      span.textContent = tokens[i].text;
      span.className = reciter.missed.has(i) ? "missed" : reciter.unclear.has(i) ? "unclear" : "";
    } else {
      const cue = letters || (here && reciter.misses >= 2);
      span.textContent = cue ? firstLetter(tokens[i].text) : "";
      span.className = `${cue ? "cue" : "blank"}${here ? " here" : ""}${here && reciter.misses ? " wrong" : ""}`;
    }
    if (numbers.has(i)) numbers.get(i).classList.toggle("off", i > reciter.revealed && isHidden[i]);
  }

  // ── Controls
  const progress = el("div", { class: "bar" }, el("div"));
  const status = el("p", { class: "status", "aria-live": "polite" });
  const controls = el("div", { class: "controls" });
  const saidIt = button("I said it", () => accept(true));
  const skip = button("Skip word", () => accept(false), "btn quiet");
  let mode = modes[0];

  const mic = button("🎤", () => (listener.listening ? listener.stop() : listen()), "mic", { "aria-label": "Microphone" });
  const listener = new Listener({
    onSession: () => reciter.startSession(),
    onResults: (results) => change(() => reciter.hear(results)),
    onState: (on, problem) => {
      mic.classList.toggle("on", on);
      mic.setAttribute("aria-pressed", on);
      status.textContent = problem ?? (on ? "Listening. Start reciting." : "Tap the microphone and recite.");
    },
  });

  function listen() {
    if (finished) return;
    onMic?.();
    listener.start();
  }

  const input = el("input", {
    type: "text", autocomplete: "off", autocapitalize: "off", spellcheck: false,
    placeholder: "Type the next word, then space", "aria-label": "Next word",
    // A phone keyboard does not send reliable key events, so watch the text for a space.
    oninput: () => /\s$/.test(input.value) && checkTyped(),
  });
  input.setAttribute("autocorrect", "off");
  const form = el("form", { onsubmit: (e) => { e.preventDefault(); checkTyped(); } }, input);

  function checkTyped() {
    const typed = input.value.trim().split(/\s+/).map(norm).filter(Boolean);
    input.value = "";
    if (!typed.length) return;
    change(() => {
      for (const word of typed) {
        if (reciter.done) break;
        const i = reciter.revealed;
        if (sameWord(word, keys[i], vocabulary)) {
          reciter.accept(true);
          passVisible();
        } else {
          reciter.misses++;
          reciter.missed.add(i);
          break;
        }
      }
    });
  }

  const next = button("Show next word", () => {
    if (reciter.done) change(() => { confirmed = true; });
    else accept(true);
  }, "btn primary");
  const gotItWrong = button("I had that wrong", () => {
    if (!reciter.revealed) return;
    reciter.missed.add(reciter.revealed - 1);
    paint(reciter.revealed - 1);
  }, "btn quiet");

  function showControls() {
    listener.stop();
    // Leaving Tap mode after its last word finishes the text.
    const choose = (m) => { mode = m; showControls(); change(() => {}); };
    const tabs = modes.length > 1 && el("div", { class: "tabs" }, modes.map((m) =>
      button({ speak: "Speak", type: "Type", tap: "Tap" }[m], () => choose(m),
        m === mode ? "tab on" : "tab", { "aria-pressed": String(m === mode) })));
    // Functions, because the skip button can only be in one panel at a time.
    const parts = {
      speak: () => [mic, status, el("div", { class: "row-btns" }, saidIt, skip)],
      type: () => [form, status, el("div", { class: "row-btns" }, skip)],
      tap: () => [next, status, el("div", { class: "row-btns" }, gotItWrong)],
    }[mode]();
    controls.replaceChildren(...[tabs, ...parts].filter(Boolean));
    status.textContent = { speak: "Tap the microphone and recite.", type: "", tap: "Say each word to yourself first." }[mode];
    if (mode === "type") input.focus({ preventScroll: true });
    update();
  }

  // ── Moving through the text
  function passVisible() {
    while (!reciter.done && !isHidden[reciter.revealed]) reciter.accept(true);
  }

  function accept(said) {
    change(() => {
      reciter.accept(said);
      passVisible();
    });
    if (mode === "type") input.focus({ preventScroll: true });
  }

  function change(action) {
    if (finished) return;
    const from = Math.min(reciter.base, reciter.revealed);
    action();
    for (let i = from; i <= reciter.revealed; i++) paint(i);
    update();
    saveVerses();
    if (ended()) {
      finished = true;
      listener.stop();
      onDone({ missed: missedVerses });
    }
  }

  function update() {
    progress.firstChild.style.width = `${(100 * reciter.revealed) / tokens.length}%`;
    saidIt.hidden = reciter.misses < 3;
    if (reciter.misses) {
      status.textContent = reciter.misses < 2 ? "Not quite. Try that word again." : "Here is the first letter.";
    } else if (mode === "type" || listener.listening) {
      status.textContent = mode === "type" ? "" : "Listening.";
    }
    if (mode === "tap" && reciter.done) {
      next.textContent = "Finish";
      status.textContent = "That was the last word.";
    }
    const cursor = spans[reciter.revealed];
    if (!cursor) return;
    // Only nudge the scroll when the cursor has left the visible part.
    const [outer, inner] = [box.getBoundingClientRect(), cursor.getBoundingClientRect()];
    if (inner.bottom > outer.bottom - 8) box.scrollTop += inner.bottom - outer.bottom + 60;
  }

  // Saves a verse one word after it ends, so "I had that wrong" still counts for its last word.
  function saveVerses() {
    for (let i = settled; i < tokens.length; i++) {
      if (!tokens[i].last) continue;
      if (!ended() && reciter.revealed < i + 2) return;
      const range = Array.from({ length: i + 1 - settled }, (_, n) => settled + n);
      settled = i + 1;
      if (!range.some((n) => isHidden[n])) continue;
      const wrong = range.some((n) => reciter.missed.has(n));
      record(verseKey(tokens[i].verse), !wrong);
      if (wrong) missedVerses.push(tokens[i].verse);
    }
  }

  // Tapping the next word accepts it without any fuss.
  box.addEventListener("click", (e) => {
    if (e.target === spans[reciter.revealed]) accept(mode !== "type");
  });

  main.replaceChildren(progress, box, controls);
  reportView(verses.map((v) => v.chapter));
  passVisible();
  tokens.forEach((_, i) => paint(i));
  showControls();
  return { listen, stop: () => listener.stop(), status: (text) => { status.textContent = text; } };
}
