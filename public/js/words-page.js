// Recite, First letters and Fill in the blanks: choose a text, run it, show the result.
import { shuffle } from "./questions.js";
import { button, chooseText, el, startPage, vocabulary } from "./ui.js";
import { runWords } from "./words.js";

const PAGES = {
  recite: { title: "Recite", modes: ["speak", "type"] },
  letters: { title: "First letters", modes: ["type", "tap", "speak"], letters: true },
  blanks: { title: "Fill in the blanks", modes: ["type"], rounds: [0.15, 0.35, 0.6, 1] },
};

export function wordsPage(name) {
  const { title, modes, letters, rounds = [1] } = PAGES[name];
  startPage(title, (main) => {
    const choice = chooseText(main);
    if (!choice) return;
    const area = el("div");
    const heading = el("h2", {}, choice.title);
    main.append(heading, area);

    const count = choice.verses.reduce((n, v) => n + v.words.length, 0);
    // One fixed order, so each round hides the earlier blanks plus new ones.
    const rank = shuffle(Array.from({ length: count }, (_, i) => i));

    function run(round) {
      const limit = Math.ceil(rounds[round] * count);
      if (rounds.length > 1) heading.textContent = `${choice.title} · round ${round + 1} of ${rounds.length}`;
      runWords(area, {
        verses: choice.verses, modes, letters, vocabulary: vocabulary(),
        hidden: (i) => rank[i] < limit,
        onDone: ({ missed }) => finish(round, missed),
      });
    }

    function finish(round, missed) {
      const more = round + 1 < rounds.length;
      area.replaceChildren(el("div", { class: "done" },
        el("h3", {}, missed.length ? "Finished. These verses need another look:" : "Finished, with nothing missed."),
        missed.map((v) => el("p", { class: "verse" }, el("sup", {}, `${v.chapter}:${v.number}`), ` ${v.text}`)),
        el("div", { class: "row-btns" },
          more && button("More blanks", () => run(round + 1), "btn primary"),
          button("Do it again", () => run(round)),
          el("a", { class: "btn quiet", href: location.pathname }, "Choose another"))));
    }
    run(0);
  });
}
