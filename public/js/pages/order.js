// Put passage headings in their slots. Mouse: drag. Touch or keyboard: pick one, then pick a slot.
import { passageKey, record } from "../progress.js";
import { shuffle, verseRange } from "../questions.js";
import { button, el, knownText, reportView, startPage } from "../ui.js";

startPage("Passage order", (main) => {
  const { known, passages } = knownText();
  const choice = new URLSearchParams(location.search).get("ch");
  const chosen = choice === "all" ? passages : passages.filter((p) => p.chapter === Number(choice));
  if (chosen.length) return play(main, chosen);

  main.append(
    el("h2", {}, "One chapter"),
    el("div", { class: "tiles" }, Array.from({ length: known }, (_, i) =>
      el("a", { class: "tile", href: `?ch=${i + 1}` }, String(i + 1)))),
    el("h2", {}, "Everything you know"),
    el("a", { class: "btn primary", href: "?ch=all" }, `Place all ${passages.length} headings`));
});

function play(main, passages) {
  // A slot's `right` is the passage that belongs there; `item` is the one placed there.
  const slots = passages.map((right) => ({ right, item: null, mark: "" }));
  const chapters = [...new Set(passages.map((p) => p.chapter))];
  const recorded = new Set(); // only the first checked answer for each heading counts
  let pool = shuffle(passages);
  let selected = null;
  let message = "";
  let dragged = false;

  const slotArea = el("div");
  const poolList = el("div", { class: "pool-list" });
  const actions = el("div", { class: "check" });
  main.replaceChildren(
    el("p", { class: "muted" }, "Drag a heading to its place, or tap a heading and then tap a place."),
    el("div", { class: "order" }, slotArea, el("div", { class: "pool", "data-pool": "" }, poolList, actions)));
  reportView(chapters);
  draw();

  /** Moves a heading to a slot, or back to the pool if target is null. */
  function move(item, target) {
    const from = slots.find((s) => s.item === item);
    if (target === from || target?.mark === "right") return;
    if (from) Object.assign(from, { item: null, mark: "" });
    else pool = pool.filter((p) => p !== item);

    const before = target?.item;
    if (target) Object.assign(target, { item, mark: "" });
    else pool.push(item);
    if (before && from) from.item = before;
    else if (before) pool.push(before);
    selected = null;
    message = "";
    draw();
  }

  function check() {
    for (const slot of slots) {
      if (!slot.item || slot.mark === "right") continue;
      const right = slot.item.text === slot.right.text;
      slot.mark = right ? "right" : slot.item.chapter === slot.right.chapter ? "near" : "wrong";
      const key = passageKey(slot.item);
      if (!recorded.has(key)) record(key, right);
      recorded.add(key);
    }
    selected = null;
    const count = slots.filter((s) => s.mark === "right").length;
    message = count === slots.length ? "All in the right place." : `${count} of ${slots.length} in the right place.`;
    if (chapters.length > 1 && slots.some((s) => s.mark === "near")) message += " Orange: right chapter, wrong position.";
    draw();
  }

  function chip(item, locked = false) {
    const node = button(item.text, (e) => {
      const swap = selected && selected !== item && !pool.includes(item);
      if (swap && !dragged) return; // let the click reach the slot, which places the selected heading
      e.stopPropagation();
      if (dragged) return;
      selected = selected === item ? null : item;
      draw();
    }, `chip${selected === item ? " selected" : ""}`, { disabled: locked });
    if (!locked) node.addEventListener("pointerdown", (e) => startDrag(e, item, node));
    return node;
  }

  function drawSlot(slot) {
    const right = slot.mark === "right";
    return el("div", {
      class: `slot ${slot.mark}`, "data-slot": String(slots.indexOf(slot)),
      onclick: () => selected && move(selected, slot),
    },
    slot.item ? chip(slot.item, right) : button("Empty place", () => {}, "empty"),
    right && el("span", { class: "muted" }, verseRange(slot.right)));
  }

  function draw() {
    const scroll = poolList.scrollTop;
    slotArea.replaceChildren(...chapters.map((c) => el("section", {}, el("h3", {}, `Luke ${c}`),
      slots.filter((s) => s.right.chapter === c).map(drawSlot))));
    poolList.replaceChildren(...pool.map((p) => chip(p)));
    poolList.scrollTop = scroll;

    const done = slots.every((s) => s.mark === "right");
    const nothingNew = slots.every((s) => !s.item || s.mark === "right");
    actions.replaceChildren(...[
      message && el("p", { role: "status" }, message),
      selected && !pool.includes(selected) && button("Take it out", () => move(selected, null), "btn quiet"),
      done ? el("a", { class: "btn primary", href: location.pathname }, "Choose another")
        : button("Check", check, "btn primary", { disabled: nothingNew }),
    ].filter(Boolean));
  }

  function startDrag(down, item, node) {
    dragged = false;
    if (down.pointerType !== "mouse" || down.button !== 0) return; // touch must stay free to scroll
    let ghost = null;
    let frame = 0;
    let at = down;

    const scrollNearEdges = () => {
      if (at.clientY < 70) window.scrollBy(0, -10);
      else if (at.clientY > innerHeight - 70) window.scrollBy(0, 10);
      frame = requestAnimationFrame(scrollNearEdges);
    };
    const onMove = (e) => {
      at = e;
      if (!ghost) {
        if (Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) < 6) return;
        dragged = true;
        ghost = el("div", { class: "chip ghost", style: `width:${node.offsetWidth}px` }, item.text);
        document.body.append(ghost);
        node.classList.add("dragging");
        scrollNearEdges();
      }
      ghost.style.transform = `translate(${e.clientX - 20}px, ${e.clientY - 20}px)`;
    };
    const stop = (e) => {
      removeEventListener("pointermove", onMove);
      removeEventListener("pointerup", stop);
      removeEventListener("pointercancel", stop);
      cancelAnimationFrame(frame);
      if (!ghost) return;
      ghost.remove();
      node.classList.remove("dragging");
      // The browser may send a click right after this; it must not count as a tap.
      setTimeout(() => (dragged = false));
      if (e.type === "pointercancel") return;
      const under = document.elementFromPoint(e.clientX, e.clientY);
      const slot = under?.closest("[data-slot]");
      if (slot) move(item, slots[Number(slot.dataset.slot)]);
      else if (under?.closest("[data-pool]") && !pool.includes(item)) move(item, null);
    };
    addEventListener("pointermove", onMove);
    addEventListener("pointerup", stop);
    addEventListener("pointercancel", stop);
  }
}
