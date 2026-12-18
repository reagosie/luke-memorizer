// Every memorized passage as a stop on one path. A stop fills as the passage is learned.
import { summary } from "../practice.js";
import { MASTERED, mastery } from "../progress.js";
import { verseRange } from "../questions.js";
import { el, knownText, reportView, startPage } from "../ui.js";

startPage("Journey map", (main) => {
  const { passages } = knownText();
  reportView(passages.map((p) => p.chapter));
  main.append(
    el("h2", {}, "This week"),
    el("ol", { class: "week" }, summary().week.map((d) => {
      const name = d.date.toLocaleDateString("en-US", { weekday: "long" });
      return el("li", { class: d.full ? "full" : d.counts ? "some" : "", title: `${name}: ${d.minutes} min` },
        el("span", { class: "dot", role: "img", "aria-label": `${name}: ${d.minutes} minutes` }, d.full ? "✓" : ""), name.slice(0, 2));
    })),
    el("h2", {}, "Passages"),
    el("p", { class: "muted" }, `A stop fills as you get its heading and verses right on ${MASTERED} different days. Tap one to recite it.`),
    el("ol", { class: "map" }, passages.map((p, i) => {
      const percent = Math.round(100 * mastery(p));
      return el("li", {},
        p.chapter !== passages[i - 1]?.chapter && el("h2", {}, `Luke ${p.chapter}`),
        el("a", { href: `recite.html?ch=${p.chapter}&p=${p.startVerse}` },
          el("span", { class: "stop", style: `--fill:${percent}%` }),
          el("span", {}, p.text, el("br"), el("span", { class: "muted" }, `${verseRange(p)} · ${percent}% learned`))));
    })));
}, { practice: false });
