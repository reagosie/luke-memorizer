import { el, startPage } from "../ui.js";

const GROUPS = [
  ["Say it", "sky", [
    ["recite.html", "Recite", "Speak or type a passage from memory"],
    ["letters.html", "First letters", "Recite from the first letter of each word"],
    ["listen.html", "Listen and finish", "Hear half a verse, then say the rest"],
    ["blanks.html", "Fill in the blanks", "More words disappear each round"],
  ]],
  ["Know the order", "teal", [
    ["order.html", "Passage order", "Put the headings in their places"],
    ["chapters.html", "Which chapter?", "See a heading, name its chapter"],
    ["scramble.html", "Verse order", "Put mixed-up verses back in order"],
    ["next.html", "What comes next?", "See a verse, choose the one after it"],
  ]],
  ["Look back", "orange", [
    ["map.html", "Journey map", "See how well you know each passage"],
  ]],
];

// Going back to this page can show an old copy, so load it again for current numbers.
addEventListener("pageshow", (e) => e.persisted && location.reload());

startPage(null, (main) => {
  const row = ([href, title, about]) =>
    el("a", { class: "row", href }, el("strong", {}, title), el("span", { class: "muted" }, about));
  main.append(
    el("a", { class: "start", href: "review.html" }, el("strong", {}, "Start a short review"),
      el("span", {}, "Ten mixed questions, about two minutes")),
    ...GROUPS.map(([name, color, links]) =>
      el("section", { class: "group", style: `--group: var(--${color})` }, el("h2", {}, name), el("div", { class: "list" }, links.map(row)))));
}, { practice: false });
