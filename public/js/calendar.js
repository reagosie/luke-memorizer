// The practice calendar that opens from the streak in the top bar.
import { dayKey, practicedOn, summary } from "./practice.js";
import { button, el } from "./ui.js";

export function openCalendar() {
  const today = new Date();
  const practiced = practicedOn();
  const { streak } = summary(today);
  let month = new Date(today.getFullYear(), today.getMonth(), 1);

  const name = el("strong", { "aria-live": "polite" });
  const grid = el("div", { class: "calendar" });
  const move = (by) => {
    month = new Date(month.getFullYear(), month.getMonth() + by, 1);
    draw();
  };
  const next = button("›", () => move(1), "btn", { "aria-label": "Next month" });

  function day(date) {
    const done = practiced(date);
    const label = `${date.toLocaleDateString("en-US", { month: "long", day: "numeric" })}${done ? ", practiced" : ""}`;
    const isToday = dayKey(date) === dayKey(today);
    return el("div", { class: `day${done ? " practiced" : ""}${isToday ? " today" : ""}`, role: "img", "aria-label": label },
      done && el("span", { class: "flame" }, "🔥"), el("span", { class: "num-day" }, String(date.getDate())));
  }

  function draw() {
    const [y, m] = [month.getFullYear(), month.getMonth()];
    name.textContent = month.toLocaleDateString("en-US", { month: "long", year: "numeric" });
    next.disabled = y === today.getFullYear() && m === today.getMonth();
    const length = new Date(y, m + 1, 0).getDate();
    grid.replaceChildren(
      ...["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => el("span", { class: "muted" }, d)),
      ...Array.from({ length: month.getDay() }, () => el("span")),
      ...Array.from({ length }, (_, i) => day(new Date(y, m, i + 1))));
  }

  const dialog = el("dialog", {
    "aria-label": "Practice calendar",
    onclose: () => dialog.remove(),
    onclick: (e) => e.target === dialog && dialog.close(), // a click outside the box
  },
  el("h2", {}, streak === 1 ? "1 day in a row" : `${streak} days in a row`),
  el("p", { class: "muted" }, "A flame marks each day with at least one minute of practice."),
  el("div", { class: "month" }, button("‹", () => move(-1), "btn", { "aria-label": "Previous month" }), name, next),
  grid, button("Close", () => dialog.close(), "btn primary close"));
  draw();
  document.body.append(dialog);
  dialog.showModal();
}
