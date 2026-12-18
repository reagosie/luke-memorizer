// Turns words into the phonetic symbols the voice model reads, with the Bible names
// said correctly. The general converter (espeak) gets many of these names wrong.

// Phonetic symbols (IPA). The mark ˈ goes right before the stressed vowel.
// To fix a name, change its entry or add a line, in lower case.
const NAMES = {
  abijah: "ɐbˈaɪdʒə", abilene: "ˌæbɪlˈiːni", addi: "ˈædaɪ", alphaeus: "ælfˈiːəs", amminadab: "ɐmˈɪnədˌæb",
  amos: "ˈeɪməs", arimathea: "ˌæɹɪməθˈiːə", arphaxad: "ɑːɹfˈæksæd", augustus: "ɔːɡˈʌstəs", barabbas: "bəɹˈæbəs",
  beelzebul: "biːˈɛlzɪbˌʌl", bethphage: "bˈɛθfədʒˌiː", boaz: "bˈoʊæz", caiaphas: "kˈaɪəfəs", capernaum: "kəpˈɜːniəm",
  chorazin: "koːɹˈeɪzɪn", chuza: "kˈuːzə", cleopas: "klˈiːəpəs", cosam: "kˈoʊsəm", cyrene: "saɪɹˈiːni",
  eber: "ˈiːbɚ", eliakim: "ɪlˈaɪəkɪm", eliezer: "ˌɛliˈiːzɚ", elisha: "ɪlˈaɪʃə", emmaus: "ɪmˈeɪəs", enoch: "ˈiːnək",
  esli: "ˈɛslaɪ", gabriel: "ɡˈeɪbɹiəl", galilean: "ɡˌælɪlˈiːən", galileans: "ɡˌælɪlˈiːənz", gennesaret: "ɡənˈɛsəɹˌɛt",
  gerasenes: "ɡˈɛɹəsˌiːnz", heli: "hˈiːlaɪ", herodias: "hɛɹˈoʊdiəs", jairus: "dʒˈaɪɹəs", joanan: "dʒoʊˈænən",
  jonam: "dʒˈoʊnəm", joshua: "dʒˈɑːʃuːə", judea: "dʒuːdˈeɪə", judean: "dʒuːdˈeɪən", kenan: "kˈiːnən",
  lamech: "lˈeɪmɛk", levi: "lˈiːvaɪ", levite: "lˈiːvaɪt", maath: "mˈeɪæθ", magdalene: "mˈæɡdəlˌiːn",
  mahalalel: "məhˈæləlˌɛl", mattatha: "mˈæɾəθə", mattathias: "mˌæɾəθˈaɪəs", melea: "mˈiːliə", melki: "mˈɛlkaɪ",
  methuselah: "məθˈuːzələ", naaman: "nˈeɪəmən", nahor: "nˈeɪhoːɹ", nahum: "nˈeɪhəm", neri: "nˈiːɹaɪ", noah: "nˈoʊə",
  obed: "ˈoʊbɛd", penuel: "pɛnjˈuːəl", perez: "pˈɛɹɛz", pilate: "pˈaɪlət", pontius: "pˈɑːnʃəs",
  prophesy: "pɹˈɑːfəsˌaɪ", reu: "ɹˈiːuː", rhesa: "ɹˈiːsə", salmon: "sˈælmən", semein: "sˈɛmiːən", serug: "sˈiːɹəɡ",
  shealtiel: "ʃiːˈæltiəl", shelah: "ʃˈiːlə", sidon: "sˈaɪdən", siloam: "saɪlˈoʊəm", simeon: "sˈɪmiən",
  sodom: "sˈɑːdəm", solomon: "sˈɑːləmən", theophilus: "θiːˈɑːfɪləs", tiberius: "taɪbˈɪɹiəs", zacchaeus: "zækˈiːəs",
  zarephath: "zˈæɹɪfæθ", zechariah: "zˌɛkəɹˈaɪə", zerubbabel: "zɚɹˈʌbəbəl",
};

/** How to say a name, or undefined if the general converter can be trusted with it. */
export function nameSounds(word) {
  const name = word.toLowerCase().replace(/^[^a-z]+|[^a-z]+$/g, "");
  if (!name.endsWith("'s")) return NAMES[name];
  const base = NAMES[name.slice(0, -2)];
  if (!base) return undefined;
  return base + (/[szʃʒ]$/.test(base) ? "ᵻz" : /[ptkfθ]$/.test(base) ? "s" : "z");
}

const PUNCTUATION = /((?:\s*[;:,.!?—…"«»]+\s*)+)/;

// The same small corrections Kokoro's own library makes to espeak's output.
const tidy = (s) => s.replace(/ʲ/g, "j").replace(/r/g, "ɹ").replace(/x/g, "k").replace(/ɬ/g, "l");

async function convert(text, espeak) {
  const plain = text.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\(/g, "«").replace(/\)/g, "»");
  const say = async (s) => tidy((await espeak(s)).join(" ")).trim();
  const parts = plain.split(PUNCTUATION);
  for (let i = 0; i < parts.length; i += 2) { // the odd parts are punctuation
    if (parts[i].trim()) parts[i] = await convertPhrase(parts[i].trim(), say);
  }
  return parts.join("").trim();
}

async function convertPhrase(phrase, say) {
  const words = phrase.split(/\s+/);
  let sounds = await say(phrase);
  let from = 0;
  for (const word of words) {
    const right = nameSounds(word);
    if (!right) continue;
    const at = findWhole(sounds, await say(word), from);
    if (at.start < 0) return inPieces(words, say);
    sounds = sounds.slice(0, at.start) + right + sounds.slice(at.end);
    from = at.start + right.length;
  }
  return sounds;
}

function findWhole(sounds, part, from) {
  const padded = ` ${sounds} `;
  const start = part ? padded.indexOf(` ${part} `, from) : -1;
  return { start, end: start + part.length };
}

// Used when a name sounds different inside its phrase, so it cannot be found and swapped.
async function inPieces(words, say) {
  const out = [];
  let plain = [];
  const flush = async () => {
    if (plain.length) out.push(await say(plain.join(" ")));
    plain = [];
  };
  for (const word of words) {
    const right = nameSounds(word);
    if (!right) { plain.push(word); continue; }
    await flush();
    out.push(right);
  }
  await flush();
  return out.join(" ");
}

/**
 * Returns { sounds, cut }: the symbols for the whole text, and the position in them
 * where `second` begins. espeak(text) is the general converter.
 */
export async function pronounce(first, second, espeak) {
  if (!second) {
    const sounds = await convert(first, espeak);
    return { sounds, cut: sounds.length };
  }
  const joined = first.endsWith("—") ? first + second : `${first} ${second}`;
  const whole = await convert(joined, espeak);
  const end = await convert(second, espeak);
  // Converting the text as a whole sounds best, so use that if the second part can be found in it.
  if (whole.endsWith(end)) return { sounds: whole, cut: whole.length - end.length };
  const start = `${await convert(first, espeak)}${first.endsWith("—") ? "" : " "}`;
  return { sounds: start + end, cut: start.length };
}
