// What the voice reads for a verse. The app and the recording tool both use this file,
// so that they agree on where a verse is split and on the name of its recording.
import { joinWords } from "./questions.js";

/** The number of words the voice says before it is the user's turn. */
export const half = (verse) => Math.ceil(verse.words.length / 2);

/** The two halves of a verse: { first, second }. */
export const reading = (verse) => ({
  first: joinWords(verse.words.slice(0, half(verse))),
  second: joinWords(verse.words.slice(half(verse))),
});

/** Read by the "Hear this voice" button in the settings. */
export const SAMPLE = { first: "Good morning. I will read the first half of each verse, and then it is your turn.", second: "" };

/** A short code calculated from the text. If the text changes, its old recording is no longer found. */
export async function textId({ first, second }) {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${first}|${second}`));
  return Array.from(new Uint8Array(hash, 0, 8), (b) => b.toString(16).padStart(2, "0")).join("");
}
