// Reads the first half of each verse aloud, then listens while the user says the rest.
import { noteActivity } from "../practice.js";
import { record, verseKey } from "../progress.js";
import { half, reading } from "../reading.js";
import { canListen } from "../speech.js";
import { button, chooseText, el, startPage, vocabulary } from "../ui.js";
import * as voice from "../voice.js";
import { runWords } from "../words.js";

startPage("Listen and finish", (main, luke) => {
  let leave = () => {}; // stops whatever is running on the screen

  // Choosing a text changes the screen without loading a new page. After a page
  // load, the browser would block sound until the next tap.
  main.addEventListener("click", (e) => {
    const link = e.target.closest("a");
    if (!link || link.pathname !== location.pathname || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    history.pushState(null, "", link.href);
    show();
    scrollTo(0, 0);
  });
  addEventListener("popstate", show);
  addEventListener("pagehide", () => leave());
  show();

  function show() {
    leave();
    leave = () => {};
    main.replaceChildren();
    const choice = chooseText(main);
    if (choice) return open(choice);
    // Load the first verse of each passage on the screen, so it starts at once.
    const chapter = Number(new URLSearchParams(location.search).get("ch"));
    const passages = luke.passages.filter((p) => p.verses.some((v) => v.chapter === chapter));
    const starts = [luke.chapters[chapter - 1]?.verses[0], ...passages.map((p) => p.verses[0])].filter(Boolean);
    voice.prepare(starts.map(reading));
  }

  function open({ title, verses }) {
    const note = el("p", { class: "muted", role: "status" });
    const area = el("div");
    main.append(el("h2", {}, title), note, area);
    // Browsers only allow sound after a tap. Coming from the list, there has been one.
    if (navigator.userActivation?.hasBeenActive) showVerse(0);
    else area.append(button("Start", () => showVerse(0), "btn primary"));

    /** Reads one part, keeping the status up to date. Calls then() unless something else took over. */
    async function say(verse, part, status, then) {
      noteActivity();
      status("Loading the voice…");
      const finished = await voice.speak(reading(verse), part, () => {
        noteActivity();
        status("Listen…");
        note.textContent = voice.problem && `The recording did not play, so this is your device's voice. (${voice.problem})`;
        // Get the next two verses ready while the user is busy with this one.
        const next = verses.indexOf(verse) + 1;
        voice.prepare(verses.slice(next, next + 2).map(reading));
      });
      if (!finished) return;
      noteActivity();
      then();
    }

    function showVerse(i) {
      leave();
      voice.unlock();
      if (i >= verses.length) {
        area.replaceChildren(el("p", {}, "You reached the end."), el("div", { class: "row-btns" },
          button("Again", () => showVerse(0), "btn primary"),
          el("a", { class: "btn quiet", href: location.pathname }, "Choose another")));
        return;
      }
      const verse = verses[i];
      const exercise = el("div");
      const buttons = el("div", { class: "row-btns" });
      area.replaceChildren(el("p", { class: "muted" }, `Verse ${i + 1} of ${verses.length}`), exercise, buttons);

      let timer = 0;
      const run = runWords(exercise, {
        verses: [verse],
        hidden: (w) => w >= half(verse),
        modes: ["speak"],
        vocabulary: vocabulary(),
        onMic: voice.stop, // the microphone must not hear the reading voice
        onDone: ({ missed }) => {
          if (!missed.length) timer = setTimeout(() => showVerse(i + 1), 1500);
          run.status(missed.length ? "Finished. The red words were skipped." : "That is right.");
          buttons.replaceChildren(button("Next verse", () => showVerse(i + 1), "btn primary"));
        },
      });
      leave = () => {
        clearTimeout(timer);
        voice.stop();
        run.stop();
      };

      const readStart = () => {
        run.stop();
        say(verse, "first", run.status, () => (canListen ? run.listen() : run.status("Now say the rest.")));
      };
      const giveUp = () => {
        run.stop();
        const grade = (right) => { record(verseKey(verse), right); showVerse(i + 1); };
        const status = el("p", { class: "status" });
        exercise.replaceChildren(
          el("p", { class: "prompt" }, el("sup", {}, `${verse.chapter}:${verse.number}`), ` ${verse.text}`), status);
        buttons.replaceChildren(
          button("I had it", () => grade(true), "btn primary"), button("I missed it", () => grade(false)));
        say(verse, "second", (text) => { status.textContent = text; }, () => { status.textContent = "Did you have it?"; });
      };
      buttons.append(button("Hear it again", readStart), button("Hear the rest", giveUp, "btn quiet"));
      readStart();
    }
  }
});
