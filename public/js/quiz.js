// Runs a round of multiple-choice questions.
import { record } from "./progress.js";
import { shuffle } from "./questions.js";
import { button, el, reportView } from "./ui.js";

/** makeRound() returns a list of questions from questions.js. */
export function runQuiz(main, makeRound) {
  const first = makeRound();
  const queue = [...first];
  const missed = [];
  let timer = 0;

  function show() {
    clearTimeout(timer);
    const q = queue.shift();
    if (!q) return summary();
    reportView(q.chapters);

    const note = el("div", { class: "after", "aria-live": "polite" });
    const buttons = q.options.map((option) =>
      button(option.text, () => answer(option), q.grid ? "tile" : "option"));

    function answer(option) {
      buttons.forEach((b, i) => {
        b.disabled = true;
        if (q.options[i].correct) b.classList.add("right");
        else if (q.options[i] === option) b.classList.add("wrong");
      });
      if (!q.again) {
        record(q.key, option.correct);
        if (!option.correct) {
          missed.push(q);
          // Ask once more at the end of the round.
          queue.push({ ...q, again: true, options: q.grid ? q.options : shuffle(q.options) });
        }
      }
      const next = button("Next", show, "btn primary");
      note.append(el("p", {}, `${option.correct ? "Yes." : "Not this time."} ${q.answer}`), next);
      next.focus();
      if (option.correct) timer = setTimeout(show, 1600);
    }

    main.replaceChildren(
      el("p", { class: "muted" }, q.again ? "One more try" : `${first.length - queue.filter((x) => !x.again).length} of ${first.length}`),
      el("h2", {}, q.ask), el("p", { class: "prompt" }, q.prompt),
      el("div", { class: q.grid ? "tiles" : "options" }, buttons), note);
    window.scrollTo(0, 0);
  }

  function summary() {
    main.replaceChildren(el("div", { class: "done" },
      el("h2", {}, `${first.length - missed.length} of ${first.length} right the first time`),
      missed.length > 0 && el("p", {}, "You will see these more often:"),
      missed.map((q) => el("p", { class: "verse" }, q.prompt, el("br"), el("strong", {}, q.answer))),
      el("div", { class: "row-btns" },
        button("Another round", () => runQuiz(main, makeRound), "btn primary"),
        el("a", { class: "btn quiet", href: "./" }, "Home"))));
  }

  if (first.length) show();
  else main.replaceChildren(el("p", {}, "There is not enough memorized text for this yet."));
}
