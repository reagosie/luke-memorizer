import test from "node:test";
import assert from "node:assert/strict";
import { nameSounds, pronounce } from "../tools/voice/pronounce.js";

// A stand-in for espeak: every word becomes itself in angle marks, so results are easy to read.
const espeak = async (text) => [text.split(/\s+/).map((w) => `<${w.toLowerCase()}>`).join(" ")];

test("names get their own sounds, also with punctuation or a possessive", () => {
  assert.equal(nameSounds("Judea,"), "dʒuːdˈeɪə");
  assert.equal(nameSounds("Judea's"), "dʒuːdˈeɪəz");
  assert.equal(nameSounds("Lamech's"), "lˈeɪmɛks");
  assert.equal(nameSounds("harbor"), undefined);
});

test("a name is swapped inside its sentence, and the cut falls before the second half", async () => {
  const { sounds, cut } = await pronounce("The boat left Judea,", "and Levi’s son waited.", espeak);
  assert.equal(sounds, "<the> <boat> <left> dʒuːdˈeɪə, <and> lˈiːvaɪz <son> <waited>.");
  assert.equal(sounds.slice(cut), "<and> lˈiːvaɪz <son> <waited>.");
});

test("the cut is right when the halves meet at a long dash or have no second half", async () => {
  const dash = await pronounce("the boat—", "it sank", espeak);
  assert.equal(dash.sounds.slice(dash.cut), "<it> <sank>");
  const single = await pronounce("the boat sank.", "", espeak);
  assert.equal(single.cut, single.sounds.length);
});

test("a name that sounds different inside its phrase is still corrected", async () => {
  const shifting = async (text) => [text === "Levi" ? "<levi-alone>" : `<${text}>`];
  const { sounds } = await pronounce("then Levi spoke", "", shifting);
  assert.equal(sounds, "<then> lˈiːvaɪ <spoke>");
});
