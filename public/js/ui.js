// Shared page parts: element builder, page frame, data loading, chapter picker.
import { openCalendar } from "./calendar.js";
import { norm } from "./match.js";
import { startCounting, summary } from "./practice.js";
import { knownChapters } from "./progress.js";
import { verseRange } from "./questions.js";

/** Builds an element. Strings become text, never HTML. */
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (name === "class") node.className = value;
    else if (name.startsWith("on")) node.addEventListener(name.slice(2), value);
    else if (name.startsWith("aria-") || name.startsWith("data-") || name === "style") node.setAttribute(name, value);
    else node[name] = value;
  }
  node.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
  return node;
}

export const button = (text, onclick, cls = "btn", props = {}) =>
  el("button", { type: "button", class: cls, onclick, ...props }, text);

let luke;

async function loadLuke() {
  const res = await fetch("data/luke.json");
  if (!res.ok) throw new Error(`The text of Luke could not be loaded (error ${res.status}).`);
  const data = await res.json();
  for (const c of data.chapters) for (const v of c.verses) v.chapter = c.number;
  const all = data.chapters.flatMap((c) => c.verses);
  const place = (chapter, verse) => chapter * 1000 + verse;
  data.passages = data.chapters.flatMap((c) =>
    c.headings.map((h) => ({
      ...h,
      chapter: c.number,
      verses: all.filter((v) => place(v.chapter, v.number) >= place(c.number, h.startVerse) &&
        place(v.chapter, v.number) <= place(h.endChapter, h.endVerse)),
    })));
  return data;
}

/** Verses and passages in the memorized chapters. */
export function knownText() {
  const known = knownChapters();
  return {
    known,
    verses: luke.chapters.filter((c) => c.number <= known).flatMap((c) => c.verses),
    passages: luke.passages.filter((p) => p.chapter <= known),
  };
}

let allWords;
/** Every different word in Luke, for telling real mistakes from mishearing. */
export const vocabulary = () =>
  (allWords ??= new Set(luke.chapters.flatMap((c) => c.verses.flatMap((v) => v.words.map(norm)))));

/** API.Bible requires a usage report each time its text is shown. */
export function reportView(chapters) {
  const tokens = [...new Set(chapters)].map((n) => luke.chapters[n - 1].fumsToken).filter(Boolean);
  if (tokens.length) window.fums("trackView", tokens);
}

function setUpReporting() {
  window.fumsData = window.fumsData || [];
  window.fums = window.fums || function () { window.fumsData.push(arguments); };
  document.head.append(el("script", { src: "https://pkg.api.bible/fumsV3.min.js", async: true }));
}

function footer() {
  const fetched = new Date(luke.fetchedAt);
  const old = Date.now() - fetched > 30 * 86_400_000;
  return el("footer", {},
    el("p", {}, luke.copyright),
    el("p", {}, "Text from ", el("a", { href: "https://api.bible" }, "API.Bible"), ". NIV publisher: ",
      el("a", { href: "https://www.biblica.com" }, "Biblica"), `. Downloaded ${fetched.toLocaleDateString()}.`),
    old && el("p", { class: "warn" }, "This copy is over 30 days old and must be downloaded again."));
}

/** The slim bar with today's minutes and the streak. */
function goalBar() {
  const fill = el("div");
  const minutesText = el("span");
  const flame = button("", openCalendar, "streak");
  const update = () => {
    const { minutes, goal, streak } = summary();
    fill.style.width = `${Math.min(100, (100 * minutes) / goal)}%`;
    minutesText.textContent = `${minutes}/${goal} min`;
    flame.textContent = `🔥 ${streak}`;
    flame.setAttribute("aria-label", `${streak} days in a row. Open the calendar.`);
  };
  update();
  return { update, node: el("div", { class: "goal" }, el("span", {}, "Daily goal"), el("div", { class: "bar" }, fill), minutesText, flame) };
}

/**
 * Draws the page frame, loads the text, then calls build(main, luke).
 * Time on the page counts as practice unless practice is false.
 */
export async function startPage(title, build, { practice = true } = {}) {
  const main = el("main");
  const home = title === null;
  const goal = goalBar();
  document.body.classList.toggle("has-gear", home);
  document.body.append(
    goal.node,
    el("header", {}, home ? null : el("a", { class: "back", href: "./" }, "← Home"),
      el("h1", {}, title ?? "Luke"),
      home && el("a", { class: "gear", href: "settings.html", "aria-label": "Settings", title: "Settings" }, "⚙\uFE0E")),
    main);
  main.append(el("p", { class: "muted" }, "Loading…"));
  try {
    luke = await loadLuke();
    setUpReporting();
    main.replaceChildren();
    document.body.append(footer());
    await build(main, luke);
    if (practice) startCounting(goal.update);
  } catch (err) {
    console.error(err);
    main.replaceChildren(el("p", { class: "warn" }, err.message), button("Try again", () => location.reload()));
  }
}

/**
 * Lets the user choose a chapter, then a passage. The choice is kept in the address
 * (?ch=5&p=12, or p=all), so the browser's back button works.
 * Returns { title, verses }, or null while the user is still choosing.
 */
export function chooseText(main) {
  const params = new URLSearchParams(location.search);
  const chapter = luke.chapters[Number(params.get("ch")) - 1];
  const p = params.get("p");
  if (chapter && p === "all") return { title: `Luke ${chapter.number}`, verses: chapter.verses };
  const passage = chapter && luke.passages.find((x) => x.chapter === chapter.number && x.startVerse === Number(p));
  if (passage) return { title: `${passage.text} · ${verseRange(passage)}`, verses: passage.verses };

  if (!chapter) {
    const known = knownChapters();
    const link = (c) => el("a", { class: "tile", href: `?ch=${c.number}` }, String(c.number));
    main.append(el("h2", {}, "Choose a chapter"),
      el("div", { class: "tiles" }, luke.chapters.slice(0, known).map(link)));
    if (known < luke.chapters.length) {
      main.append(el("h3", {}, "Not memorized yet"),
        el("div", { class: "tiles later" }, luke.chapters.slice(known).map(link)));
    }
    return null;
  }
  // A passage that began in the chapter before belongs in this list too.
  const here = luke.passages.filter((x) => x.verses.some((v) => v.chapter === chapter.number));
  main.append(el("h2", {}, `Luke ${chapter.number}`),
    el("div", { class: "list" },
      el("a", { class: "row", href: `?ch=${chapter.number}&p=all` }, el("strong", {}, "Whole chapter")),
      here.map((x) => el("a", { class: "row", href: `?ch=${x.chapter}&p=${x.startVerse}` },
        x.text, el("span", { class: "muted" }, verseRange(x).replace("Luke ", ""))))),
    el("a", { class: "btn quiet", href: location.pathname }, "Other chapters"));
  return null;
}
