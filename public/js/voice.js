// Reads verses aloud: plays their recordings, or uses the device's own voice.
// A "reading" is { first, second }: two halves of one text. The recording holds the whole
// text, and playing stops between the halves. So the voice does not drop at the end of the
// first half, as it would at the end of a sentence. tools/voice/ makes the recordings.
import { textId } from "./reading.js";
import { RECORDED, VOICE_NAMES } from "./voices.js";

const STORE = "luke.voice.v1";
const KEEP = 24; // sounds kept in memory
const FADE = 0.02; // seconds. A sudden stop makes a click.
export const DEVICE_VOICE = "device";
export const VOICES = [...Object.entries(VOICE_NAMES), [DEVICE_VOICE, "This device's own voice"]];

let chosen = RECORDED[0];
try {
  const saved = JSON.parse(localStorage.getItem(STORE) ?? "{}").voice;
  if (VOICES.some(([id]) => id === saved)) chosen = saved;
} catch { /* storage is blocked or damaged: use the first voice */ }

// Older versions of the app downloaded a voice model of up to 330 MB. Free that space.
globalThis.caches?.open("transformers-cache").then(async (store) => {
  for (const request of await store.keys()) if (request.url.includes("/Kokoro-82M")) await store.delete(request);
}).catch(() => {});

export const currentVoice = () => chosen;

/** Why the device's own voice was used for the newest reading, or "" if the recording played. */
export let problem = "";

const lists = new Map(); // voice -> promise of its list of recordings
const sounds = new Map(); // "voice|first|second" -> promise of { buffer, cutAt }

async function download(address, options) {
  const res = await fetch(address, options);
  if (!res.ok) throw new Error(`The recording could not be loaded (${res.status}).`);
  return res;
}

/** Keeps the result of make() under a key. A failure is forgotten, so it can be tried again. */
function remember(map, key, make) {
  if (!map.has(key)) {
    const promise = make();
    map.set(key, promise);
    promise.catch(() => map.delete(key));
  }
  return map.get(key);
}

function getSound(reading) {
  const voice = chosen;
  const sound = remember(sounds, `${voice}|${reading.first}|${reading.second}`, async () => {
    const list = await remember(lists, voice, async () => (await download(`data/voice/${voice}.json`, { cache: "no-cache" })).json());
    const entry = list[await textId(reading)];
    if (!entry) throw new Error("This verse has no recording yet.");
    const [file, cutAt] = entry;
    const bytes = await (await download(`data/voice/${file}`)).arrayBuffer();
    // This kind of AudioContext can unpack sound before the first tap.
    return { buffer: await new OfflineAudioContext(1, 1, 48000).decodeAudioData(bytes), cutAt };
  });
  if (sounds.size > KEEP) sounds.delete(sounds.keys().next().value);
  return sound;
}

/** Loads recordings early, so speak() can start at once. */
export function prepare(readings) {
  if (chosen === DEVICE_VOICE) return;
  for (const reading of readings) getSound(reading).catch(() => {}); // speak() tries again
}

let context = null;
/** Call from a tap: browsers only allow sound after one. */
export function unlock() {
  context ??= new AudioContext();
  context.resume();
}

let turn = 0; // grows with each speak() and stop(), so older ones know they are over
let source = null;
let utterance = null; // Chrome can drop its end event if nothing refers to it

export function stop() {
  turn++;
  source?.stop();
  source = null;
  globalThis.speechSynthesis?.cancel();
}

/**
 * Reads one part of a reading aloud, "first" or "second". onStart runs when the sound begins.
 * Resolves to true when it has been read to the end, or false if it was stopped.
 */
export async function speak(reading, part, onStart = () => {}) {
  stop();
  const mine = turn;
  problem = "";
  if (chosen !== DEVICE_VOICE) {
    try {
      const { buffer, cutAt } = await getSound(reading);
      if (mine !== turn) return false;
      onStart();
      await (part === "first" ? play(buffer, 0, cutAt) : play(buffer, cutAt, buffer.duration));
      return mine === turn;
    } catch (err) {
      console.error(err);
      if (mine !== turn) return false;
      problem = err.message || "unknown error";
    }
  }
  if (!globalThis.speechSynthesis) throw new Error("This browser cannot read text aloud.");
  onStart();
  await new Promise((resolve) => {
    utterance = new SpeechSynthesisUtterance(reading[part]);
    Object.assign(utterance, { lang: "en-US", rate: 0.95, onend: resolve, onerror: resolve });
    speechSynthesis.speak(utterance);
  });
  return mine === turn;
}

/** Plays a buffer between two times, in seconds. */
function play(buffer, from, to) {
  unlock();
  const length = Math.max(to - from, FADE);
  const volume = context.createGain();
  volume.connect(context.destination);
  source = context.createBufferSource();
  source.buffer = buffer;
  source.connect(volume);
  const start = context.currentTime + 0.01;
  volume.gain.setValueAtTime(1, start + length - FADE);
  volume.gain.linearRampToValueAtTime(0, start + length);
  return new Promise((resolve) => {
    source.onended = resolve; // also runs after stop()
    source.start(start, from, length);
  });
}

export function setVoice(voice) {
  stop();
  chosen = voice;
  try {
    localStorage.setItem(STORE, JSON.stringify({ voice }));
  } catch { /* carry on without saving */ }
}
