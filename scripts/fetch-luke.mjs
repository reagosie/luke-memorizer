// Downloads Luke (NIV) from API.Bible and writes public/data/luke.json.
// Run: node scripts/fetch-luke.mjs   (needs Node 20.12 or newer)
//
// The key comes from API_BIBLE_KEY, set in .env or in the environment (Netlify).
// API.Bible requires stored text to be refreshed at least every 30 days,
// so run this again before then. "fetchedAt" in the output records the date.

import { existsSync } from "node:fs";
import { mkdir, rename, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const API = "https://rest.api.bible/v1";
const NIV_ID = "78a9f6124f344018-01"; // New International Version 2011
const CHAPTER_COUNT = 24;
// Verses the NIV leaves out of its main text. API.Bible still counts them.
const OMITTED_VERSES = { 17: [36], 23: [17] };

const root = new URL("../", import.meta.url);
const envFile = fileURLToPath(new URL(".env", root));
const outFile = fileURLToPath(new URL("public/data/luke.json", root));

async function getJson(path, key) {
  const res = await fetch(API + path, {
    headers: { "api-key": key },
    signal: AbortSignal.timeout(30_000),
  });
  if (res.status === 401 || res.status === 403) {
    throw new Error(`API.Bible refused the request (${res.status}). Check the key and that the NIV is enabled for it.`);
  }
  if (!res.ok) throw new Error(`API.Bible returned ${res.status} for ${path}`);
  return res.json();
}

const tidy = (s) => s.replace(/\s+/g, " ").replace(/— /g, "—").trim();
const plainText = (node) => node.text ?? (node.items ?? []).map(plainText).join("");

const hasLetterOrDigit = (s) => /[\p{L}\p{N}]/u.test(s);

// Splits verse text into words that can each be spoken.
// A long dash also separates words ("righteous—to" becomes "righteous—" and "to"),
// so a word ending in a long dash has no space after it.
// Punctuation standing alone is never a word: an opening quote mark joins the next
// word and any other mark joins the previous one, so no text is lost.
function splitWords(text) {
  const words = [];
  let opening = "";
  for (const piece of text.match(/[^\s—]+—*|—+/g) ?? []) {
    if (hasLetterOrDigit(piece)) {
      words.push(opening + piece);
      opening = "";
    } else if (/^[“‘(]+$/.test(piece) || !words.length) {
      opening += `${piece} `;
    } else {
      words[words.length - 1] += /^—/.test(piece) ? piece : ` ${piece}`;
    }
  }
  const withoutSpaces = (s) => s.replace(/\s/g, "");
  if (opening || !words.every(hasLetterOrDigit) || withoutSpaces(words.join("")) !== withoutSpaces(text)) {
    throw new Error(`Could not split this verse into words: "${text}"`);
  }
  return words;
}

// Turns API.Bible's nested content into a flat list of headings and verses.
function parseChapter(number, { data, meta }) {
  const verses = new Map(); // verse number -> text
  const headings = [];
  let current = null; // the verse being read; a verse can run over several paragraphs
  let pending = []; // headings waiting for their first verse

  function addText(text, verse) {
    if (!text.trim() && !verses.has(verse)) return;
    for (const h of pending) {
      h.startVerse = verse;
      if (verses.has(verse)) h.startsMidVerse = true; // as in Luke 9:43
    }
    pending = [];
    verses.set(verse, (verses.get(verse) ?? "") + text);
  }

  function walk(node) {
    if (node.name === "verse") {
      current = Number(node.attrs.number);
      if (!Number.isInteger(current)) {
        throw new Error(`Luke ${number}: unexpected verse number "${node.attrs.number}"`);
      }
      return; // its only child is the printed number, which is not verse text
    }
    if (node.type === "text") {
      const id = node.attrs?.verseId;
      const verse = id ? Number(id.split(".")[2]) : current;
      if (Number.isInteger(verse)) addText(node.text, verse);
      else if (node.text.trim()) throw new Error(`Luke ${number}: text outside any verse: "${node.text}"`);
      return;
    }
    for (const child of node.items ?? []) walk(child);
  }

  for (const para of data.content) {
    if (!plainText(para).trim()) continue; // blank lines and empty markers
    const style = para.attrs?.style ?? "";
    if (/^s\d?$/.test(style)) {
      const heading = { text: tidy(plainText(para)), startVerse: null };
      headings.push(heading);
      pending.push(heading);
    } else if (/^(p|m|b|nb|li|pi|mi|pc|pm|pmo|pmc|pmr|q|qm|qr|qc)\d?$/.test(style)) {
      walk(para);
      // Keep words apart when a verse continues in the next paragraph.
      if (verses.has(current)) verses.set(current, verses.get(current) + " ");
    } else {
      throw new Error(`Luke ${number}: unknown paragraph style "${style}": "${tidy(plainText(para))}"`);
    }
  }

  if (!verses.size) throw new Error(`Luke ${number}: no verses found`);
  if (pending.length) throw new Error(`Luke ${number}: heading with no verses after it: "${pending[0].text}"`);

  const expected = data.verseCount - (OMITTED_VERSES[number]?.length ?? 0);
  if (verses.size !== expected) {
    throw new Error(`Luke ${number}: found ${verses.size} verses but expected ${expected}`);
  }

  return {
    number,
    fumsToken: meta?.fumsToken ?? null, // for API.Bible's required usage reporting
    headings,
    verses: [...verses].map(([verse, raw]) => {
      const text = tidy(raw);
      return { number: verse, text, words: splitWords(text) };
    }),
    copyright: data.copyright,
  };
}

// Adds endChapter and endVerse to every heading. A passage runs until the next heading,
// which can be in the next chapter (Luke 22:66 to 23:25).
function addPassageEnds(chapters) {
  let open = null; // the passage still running
  const end = (chapter, verse) => Object.assign(open, { endChapter: chapter, endVerse: verse });

  for (const { number, headings, verses } of chapters) {
    const first = verses[0].number;
    if (!open && headings[0]?.startVerse !== first) {
      throw new Error(`Luke ${number}: the first verses have no heading`);
    }
    for (const heading of headings) {
      // If a heading starts its chapter, the passage before it already ended last chapter.
      if (open && heading.startVerse > first) {
        const last = heading.startsMidVerse
          ? heading.startVerse
          : verses.filter((v) => v.number < heading.startVerse).at(-1).number;
        end(number, last);
      }
      open = heading;
    }
    end(number, verses.at(-1).number);
  }
}

async function main() {
  if (existsSync(envFile)) process.loadEnvFile(envFile);
  const key = process.env.API_BIBLE_KEY?.trim();
  if (!key) throw new Error("API_BIBLE_KEY is missing. Add it to .env (see .env.example).");

  const query = new URLSearchParams({
    "content-type": "json",
    "include-notes": "false",
    "include-titles": "true",
    "include-chapter-numbers": "false",
    "include-verse-numbers": "true",
    "include-verse-spans": "false",
  });

  const chapters = [];
  let copyright = "";
  for (let n = 1; n <= CHAPTER_COUNT; n++) {
    const response = await getJson(`/bibles/${NIV_ID}/chapters/LUK.${n}?${query}`, key);
    const { copyright: notice, ...chapter } = parseChapter(n, response);
    copyright ||= tidy(notice ?? "");
    chapters.push(chapter);

    console.log(`Luke ${n}: ${chapter.verses.length} verses, ${chapter.headings.length} headings`);
  }
  if (!copyright) throw new Error("API.Bible sent no copyright notice, and the app must show one.");

  addPassageEnds(chapters);

  // Write to a temporary file first, so a failure never leaves a half-written luke.json.
  const output = { book: "Luke", translation: "NIV", copyright, fetchedAt: new Date().toISOString(), chapters };
  await mkdir(new URL("public/data/", root), { recursive: true });
  const tempFile = `${outFile}.tmp`;
  try {
    await writeFile(tempFile, JSON.stringify(output));
    await rename(tempFile, outFile);
  } catch (err) {
    await rm(tempFile, { force: true });
    throw err;
  }
  console.log(`Wrote ${outFile}`);
}

main().catch((err) => {
  console.error(`Failed: ${err.message}${err.cause ? ` (${err.cause.code ?? err.cause.message})` : ""}`);
  process.exitCode = 1;
});
