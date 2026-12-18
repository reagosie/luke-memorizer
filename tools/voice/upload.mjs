// Copies the recordings from public/data/voice/ to the site's private file storage (Netlify Blobs).
// Run: npm run upload
// .env must hold NETLIFY_SITE_ID and NETLIFY_AUTH_TOKEN. Only new files are sent.
// It stops if it would delete many online recordings. To allow that: npm run upload -- --force
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { getStore } from "@netlify/blobs";
import { RECORDED } from "../../public/js/voices.js";

const envFile = fileURLToPath(new URL("../../.env", import.meta.url));
if (existsSync(envFile)) process.loadEnvFile(envFile);
const { NETLIFY_SITE_ID: siteID, NETLIFY_AUTH_TOKEN: token } = process.env;
if (!siteID || !token) throw new Error("Put NETLIFY_SITE_ID and NETLIFY_AUTH_TOKEN in .env first. README.md says where to find them.");

const folder = new URL("../../public/data/voice/", import.meta.url);
const store = getStore({ name: "voice", siteID, token });

async function inParallel(items, work) {
  const queue = [...items];
  await Promise.all(Array.from({ length: 8 }, async () => {
    for (let item; (item = queue.shift()); ) await work(item);
  }));
}

const wanted = new Set();
const lists = new Map(); // kept from here on, because a recorder may still be adding to the files
for (const voice of RECORDED) {
  const list = await readFile(new URL(`${voice}.json`, folder), "utf8");
  lists.set(`${voice}.json`, list);
  for (const [name] of Object.values(JSON.parse(list))) wanted.add(name);
}
const online = new Set((await store.list()).blobs.map((b) => b.key));
const missing = [...wanted].filter((name) => !online.has(name));
const replaced = [...online].filter((name) => name.endsWith(".ogg") && !wanted.has(name));
if (replaced.length > wanted.size / 10 && !process.argv.includes("--force")) {
  throw new Error(`This would delete ${replaced.length} online recordings that are not on this computer. Nothing was changed. `
    + "Run npm run record first, or use npm run upload -- --force if that is what you want.");
}
console.log(`${wanted.size} recordings, ${missing.length} to send.`);
let sent = 0;
await inParallel(missing, async (name) => {
  await store.set(name, new Blob([await readFile(new URL(name, folder))]));
  if (++sent % 100 === 0) console.log(`${sent} of ${missing.length} sent`);
});
// The lists go last, so the site never points to a recording that is not there yet.
await inParallel(lists, ([name, list]) => store.set(name, list));
// Remove recordings that were replaced.
await inParallel(replaced, (name) => store.delete(name));
console.log("The recordings are online.");
