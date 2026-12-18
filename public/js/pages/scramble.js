// Put mixed-up verses back in order, a few at a time.
import { record, verseKey } from "../progress.js";
import { evenGroups, shuffle } from "../questions.js";
import { button, chooseText, el, reportView, startPage } from "../ui.js";

startPage("Verse order", (main) => {
  const choice = chooseText(main);
  if (!choice) return;
  const groups = evenGroups(choice.verses, 6);
  const heading = el("h2");
  const area = el("div");
  main.append(heading, area);
  startGroup(0);

  function startGroup(g) {
    const right = groups[g];
    let placed = [];
    let pool = shuffle(right);
    let checked = false; // only the first check is recorded
    let note = "Tap the verses in order. Tap a placed verse to take it back.";
    heading.textContent = `${choice.title} · part ${g + 1} of ${groups.length}`;
    reportView(right.map((v) => v.chapter));
    draw();

    function check() {
      const same = placed.findIndex((v, i) => v !== right[i]);
      if (!checked) placed.forEach((v, i) => record(verseKey(v), v === right[i]));
      checked = true;
      if (same === -1) return finish();
      note = same ? `The first ${same} are right. Try the rest again.` : "The first verse is not right. Try again.";
      pool = shuffle(placed.slice(same));
      placed = placed.slice(0, same);
      draw();
    }

    function draw() {
      const put = (v) => { pool = pool.filter((x) => x !== v); placed.push(v); draw(); };
      const take = (v) => { placed = placed.filter((x) => x !== v); pool.push(v); draw(); };
      area.replaceChildren(
        el("p", { class: "muted", role: "status" }, note),
        el("ol", { class: "placed" }, placed.map((v) => el("li", {}, button(v.text, () => take(v), "option")))),
        el("div", { class: "options" }, pool.map((v) => button(v.text, () => put(v), "option"))),
        pool.length ? "" : button("Check", check, "btn primary"));
    }

    function finish() {
      area.replaceChildren(
        el("p", { role: "status" }, "That is the right order."),
        el("div", {}, right.map((v) =>
          el("p", { class: "verse" }, el("sup", {}, `${v.chapter}:${v.number}`), ` ${v.text}`))),
        g + 1 < groups.length ? button("Next part", () => startGroup(g + 1), "btn primary")
          : el("a", { class: "btn primary", href: location.pathname }, "Choose another"));
    }
  }
});
