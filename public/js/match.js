// Compares spoken words with the text. No browser code here, so Node can test it.

const HOMOPHONES = [
  "to too two", "there their theyre", "hear here", "son sun", "for four fore", "by buy bye",
  "see sea", "seas sees seize", "no know", "knows nose", "knew new", "one won", "your youre",
  "our hour are", "hours ours", "whose whos", "right write rite", "way weigh", "whole hole",
  "pray prey", "prophet profit", "prophets profits", "sell cell", "piece peace", "bread bred",
  "raise rays raze", "heal heel", "healed heeled", "sow sew so", "sown sewn", "threw through",
  "would wood", "week weak", "be bee", "in inn", "not knot", "led lead", "passed past",
  "praise prays preys", "tail tale", "reign rain rein", "sight site cite", "mary marry merry",
  "road rode rowed", "altar alter", "soul sole", "souls soles", "steal steel", "wait weight",
  "which witch", "where wear ware", "whether weather", "some sum", "made maid", "meet meat",
  "great grate", "flour flower", "feet feat", "eight ate", "bear bare", "born borne",
  "die dye", "do due dew", "him hymn", "holy wholly", "night knight", "sent scent cent",
  "sore soar", "tied tide", "vain vein", "council counsel", "seen scene", "red read",
  "blew blue", "hair heir", "air heir", "root route", "roots routes", "berry bury", "oh o owe",
  "isaiah isiah", "elijah alijah", "jairus gyrus", "levi levy", "herod harod",
].map((group) => new Set(group.split(" ")));

const ONES = ("zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen " +
  "fifteen sixteen seventeen eighteen nineteen").split(" ");
const TENS = ",,twenty,thirty,forty,fifty,sixty,seventy,eighty,ninety".split(",");
const ORDINALS = { "1st": "first", "2nd": "second", "3rd": "third", "4th": "fourth", "5th": "fifth",
  "6th": "sixth", "7th": "seventh", "8th": "eighth", "9th": "ninth", "10th": "tenth" };

/** Lower-cases a word and drops punctuation, accents, apostrophes and hyphens. */
export const norm = (word) =>
  word.normalize("NFD").toLowerCase().replace(/[^a-z0-9]/g, "");

/** Writes a whole number up to 999,999 in words. */
export function numberToWords(n) {
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? ` ${ONES[n % 10]}` : "");
  const [size, name] = n < 1000 ? [100, "hundred"] : [1000, "thousand"];
  const rest = n % size;
  return `${numberToWords(Math.floor(n / size))} ${name}${rest ? ` ${numberToWords(rest)}` : ""}`;
}

/** Splits a transcript into normalized words, with digits written out ("12" -> "twelve"). */
export function spokenWords(transcript) {
  return transcript.split(/[\s—–]+/).flatMap((raw) => {
    const bare = raw.toLowerCase().replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, "");
    if (ORDINALS[bare]) return [ORDINALS[bare]];
    const digits = bare.replace(/,/g, "");
    if (/^\d{1,6}$/.test(digits)) return numberToWords(Number(digits)).split(" ");
    const word = norm(raw);
    return word ? [word] : [];
  });
}

/** True if a and b differ by at most one added, removed or changed letter. */
export function withinOneEdit(a, b) {
  if (a.length > b.length) [a, b] = [b, a];
  if (b.length - a.length > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return a.length === b.length ? a.slice(i + 1) === b.slice(i + 1) : a.slice(i) === b.slice(i + 1);
}

/**
 * Does the spoken word count as the expected word?
 * `vocabulary` holds every word in Luke. A near miss that is a different real word
 * ("would" for "could") is a mistake in reciting, not in hearing, so it is refused.
 * A missing or extra last letter ("disciple" for "disciples") is still accepted.
 */
export function sameWord(spoken, expected, vocabulary = new Set()) {
  if (spoken === expected) return true;
  if (HOMOPHONES.some((group) => group.has(spoken) && group.has(expected))) return true;
  if (expected.length < 5 || !withinOneEdit(spoken, expected)) return false;
  return !vocabulary.has(spoken) || spoken.startsWith(expected) || expected.startsWith(spoken);
}

/** Follows one recitation: which words are revealed, and how often the next one was missed. */
export class Reciter {
  constructor(keys, vocabulary) {
    this.keys = keys; // normalized words of the text
    this.vocabulary = vocabulary;
    this.revealed = 0; // words before this index are shown; it never goes down
    this.misses = 0; // failed tries at the next word
    this.unclear = new Set(); // words stepped over because they were not heard clearly
    this.missed = new Set(); // words the user skipped or got wrong
    this.startSession();
  }

  get done() {
    return this.revealed >= this.keys.length;
  }

  /** Call whenever speech recognition starts or restarts: its result list starts empty. */
  startSession() {
    this.base = this.revealed; // where the first unfinished result starts in the text
    this.nextResult = 0; // index of the first unfinished result
    this.ignore = []; // per result: spoken words already dealt with by a tap or skip
    this.heard = []; // per result: spoken word count so far
    this.lastFinal = null;
  }

  /**
   * Takes the full result list: [{ isFinal, alternatives: [transcript, ...] }, ...].
   * `now` is a time in milliseconds.
   */
  hear(results, now = Date.now()) {
    let start = this.base;
    for (let i = this.nextResult; i < results.length && !this.done; i++) {
      const { isFinal, alternatives } = results[i];
      const top = spokenWords(alternatives[0] ?? "");
      this.heard[i] = top.length;

      const drop = Math.max(this.ignore[i] ?? 0, this.#repeatedWords(top, now));
      let best = null;
      for (const transcript of alternatives) {
        const spoken = spokenWords(transcript).slice(drop);
        if (!spoken.length) continue;
        const r = this.#follow(spoken, start, isFinal);
        if (!best || r.end > best.end || (r.end === best.end && r.unclear.length < best.unclear.length)) best = r;
      }

      if (best && best.end >= this.revealed) {
        for (let w = start; w < best.end; w++) this.unclear.delete(w);
        for (const w of best.unclear) this.unclear.add(w);
        if (best.end > this.revealed) this.misses = 0;
        this.revealed = best.end;
        if (isFinal && best.leftover) this.misses++;
      }
      start = best ? Math.max(best.end, start) : start;
      if (isFinal) {
        this.base = start = this.revealed;
        this.nextResult = i + 1;
        this.lastFinal = { words: top, at: now };
      }
    }
  }

  /** Moves past the next word by hand. `said` is true for "I said it", false for a skip. */
  accept(said) {
    if (this.done) return;
    if (!said) this.missed.add(this.revealed);
    this.revealed++;
    this.misses = 0;
    this.base = this.revealed;
    this.ignore = [...this.heard];
  }

  /**
   * Android Chrome can send one sentence as several finished results, each repeating
   * the one before ("one", "one day", "one day as"). Returns how many words to drop.
   */
  #repeatedWords(words, now) {
    const last = this.lastFinal;
    if (!last?.words.length || !last.words.every((w, i) => w === words[i])) return 0;
    // The very same words again may be a real second try, unless they come at once.
    return words.length > last.words.length || now - last.at < 700 ? last.words.length : 0;
  }

  /** Walks the spoken words along the text from `start`. */
  #follow(spoken, start, isFinal) {
    const unclear = [];
    let run = this.#run(spoken, 0, start);
    let { s, t } = run;
    while (s < spoken.length && t < this.keys.length) {
      const next = this.#resume(spoken, s, t, isFinal);
      if (!next) break;
      if (next.skipped) unclear.push(t);
      ({ s, t } = next);
    }
    return { end: t, unclear, leftover: s < spoken.length && t < this.keys.length };
  }

  /**
   * After a word that did not match, looks for the place where the speech and the text
   * agree again. A lone match in mid-sentence proves little ("the" is everywhere), so:
   * - the expected word needs a second match after it, or must end a finished result;
   * - stepping over one misheard word needs three matches in a row after it.
   */
  #resume(spoken, from, t, isFinal) {
    for (let s = from; s < spoken.length; s++) {
      const retry = this.#run(spoken, s, t);
      if (retry.t - t >= 2 || (retry.t > t && isFinal && retry.s === spoken.length)) return retry;
      const over = this.#run(spoken, s, t + 1);
      if (over.t - (t + 1) >= 3) return { ...over, skipped: true };
    }
    return null;
  }

  /** Matches as many words in a row as possible. */
  #run(spoken, s, t) {
    for (let step; (step = this.#step(spoken, s, t)); ) {
      s += step[0];
      t += step[1];
    }
    return { s, t };
  }

  /** Matches one place: returns [spoken words used, text words used], or null. */
  #step(spoken, s, t) {
    if (s >= spoken.length || t >= this.keys.length) return null;
    if (sameWord(spoken[s], this.keys[t], this.vocabulary)) return [1, 1];
    // One text word heard as several ("seventy two" for "seventy-two").
    for (let n = 2; n <= 4 && s + n <= spoken.length; n++) {
      if (spoken.slice(s, s + n).join("") === this.keys[t]) return [n, 1];
    }
    // Several text words heard as one ("cannot" for "can not").
    for (let n = 2; n <= 3 && t + n <= this.keys.length; n++) {
      if (this.keys.slice(t, t + n).join("") === spoken[s]) return [1, n];
    }
    // "100" is written out as "one hundred", but the text says "a hundred".
    if (spoken[s] === "one" && this.keys[t] === "a" &&
        /^(hundred|thousand)$/.test(spoken[s + 1] ?? "") && spoken[s + 1] === this.keys[t + 1]) return [2, 2];
    return null;
  }
}
