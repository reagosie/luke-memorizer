import { setGoal, summary } from "../practice.js";
import { knownChapters, setKnownChapters } from "../progress.js";
import { SAMPLE } from "../reading.js";
import { button, el, startPage } from "../ui.js";
import * as voice from "../voice.js";

startPage("Settings", (main, luke) => {
  const setting = (id, label, value, options, save) => {
    const select = el("select", { id, onchange: () => save(select.value) },
      options.map(([v, text]) => el("option", { value: v }, text)));
    select.value = value;
    return el("p", { class: "setting" }, el("label", { htmlFor: id }, label), select);
  };

  const status = el("p", { class: "muted", role: "status" });
  const say = (text) => { status.textContent = text; };
  async function sample() {
    voice.unlock();
    say("Loading the voice…");
    const finished = await voice.speak(SAMPLE, "first", () => say("Playing…"));
    if (finished) say(voice.problem ? `The recording did not play, so that was your device's voice. (${voice.problem})` : "");
  }

  main.append(
    el("div", { class: "list" },
      setting("goal", "Daily goal", summary().goal,
        [5, 10, 15, 20, 30, 45, 60].map((n) => [n, `${n} minutes`]),
        (n) => { setGoal(Number(n)); location.reload(); }), // redraws the goal bar
      setting("known", "Memorized through chapter", knownChapters(),
        luke.chapters.map((c) => [c.number, String(c.number)]), (n) => setKnownChapters(Number(n))),
      setting("voice", "Reading voice", voice.currentVoice(), voice.VOICES, (v) => { voice.setVoice(v); say(""); })),
    button("Hear this voice", sample), status,
    el("p", { class: "muted" }, "Settings and progress are saved on this device only."));
}, { practice: false });
