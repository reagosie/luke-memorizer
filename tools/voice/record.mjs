// Records every verse of Luke and saves the sound files in public/data/voice/.
// Run: npm run record              (both voices, one after the other)
//      npm run record af_heart     (one voice)
//
// It only makes what is missing. So it can be stopped at any time, and after a change to a
// name in pronounce.js, it makes only the verses with that name again.
// Each voice has a list, <voice>.json: { text id: [file name, seconds where the second half begins] }.
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { constants, setPriority } from "node:os";
import { fileURLToPath } from "node:url";
import ffmpeg from "ffmpeg-static";
import { reading, SAMPLE, textId } from "../../public/js/reading.js";
import { RECORDED } from "../../public/js/voices.js";
import { startSpeaker } from "./speaker.mjs";

const data = new URL("../../public/data/", import.meta.url);
const folder = new URL("voice/", data);

/** Saves sound as a small Opus file (about 4 KB for each second). */
function encode(audio, rate, file) {
  return new Promise((resolve, reject) => {
    const run = spawn(ffmpeg, ["-v", "error", "-y", "-f", "f32le", "-ar", rate, "-ac", 1, "-i", "-",
      "-c:a", "libopus", "-b:a", "32k", "-f", "ogg", file].map(String), { stdio: ["pipe", "ignore", "pipe"] });
    let problem = "";
    run.stderr.on("data", (text) => { problem += text; });
    run.on("error", reject);
    run.on("close", (code) => (code ? reject(new Error(`ffmpeg: ${problem}`)) : resolve()));
    run.stdin.on("error", () => {}); // "close" reports what went wrong
    run.stdin.end(Buffer.from(audio.buffer, audio.byteOffset, audio.byteLength));
  });
}

// Write under another name first, so a stopped run never leaves half a file behind.
async function replaceFile(name, write) {
  const part = fileURLToPath(new URL(`${name}.part`, folder));
  await write(part);
  await rename(part, new URL(name, folder));
}

async function recordVoice(speaker, voice, readings) {
  const listFile = new URL(`${voice}.json`, folder);
  const old = existsSync(listFile) ? JSON.parse(await readFile(listFile, "utf8")) : {};
  const list = {};
  const save = (entries) => replaceFile(`${voice}.json`, (file) => writeFile(file, JSON.stringify(entries)));
  let made = 0;
  for (const [i, { first, second }] of readings.entries()) {
    const id = await textId({ first, second });
    const said = await speaker.sounds(first, second);
    const name = `${createHash("sha256").update(`${voice}|${said.cut}|${said.sounds}`).digest("hex").slice(0, 16)}.ogg`;
    if (old[id]?.[0] === name && existsSync(new URL(name, folder))) {
      list[id] = old[id];
      continue;
    }
    const { audio, rate, cutAt } = await speaker.speak(said, voice);
    await replaceFile(name, (file) => encode(audio, rate, file));
    list[id] = [name, Number((cutAt / rate).toFixed(3))];
    await save({ ...old, ...list });
    if (++made % 25 === 0) console.log(`${voice}: ${i + 1} of ${readings.length}`);
  }
  await save(list); // without texts that no longer exist
  console.log(`${voice}: finished. ${made} made, ${readings.length - made} were already there.`);
}

const voices = process.argv.length > 2 ? process.argv.slice(2) : RECORDED;
const unknown = voices.filter((v) => !RECORDED.includes(v));
if (unknown.length) throw new Error(`Unknown voice: ${unknown}. Choose from ${RECORDED}.`);

const luke = JSON.parse(await readFile(new URL("luke.json", data), "utf8"));
const readings = [SAMPLE, ...luke.chapters.flatMap((c) => c.verses).map(reading)];
await mkdir(folder, { recursive: true });
setPriority(constants.priority.PRIORITY_LOW); // other programs go first, because this takes hours
const speaker = await startSpeaker();
for (const voice of voices) await recordVoice(speaker, voice, readings);
