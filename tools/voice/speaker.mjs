// Turns text into sound with the Kokoro voice model, on this computer.
import { KokoroTTS } from "kokoro-js";
import { phonemize } from "phonemizer";
import { pronounce } from "./pronounce.js";

const MODEL = "onnx-community/Kokoro-82M-v1.0-ONNX-timestamped"; // this version reports its timing
const SAMPLES_PER_STEP = 600; // the model counts time in steps of 1/40 second

export async function startSpeaker(device = "cpu") {
  const tts = await KokoroTTS.from_pretrained(MODEL, { device, dtype: "fp32" });
  // The library drops the model's timing output, so keep it here as it passes by.
  let durations = null; // how many steps each symbol of the newest sound lasts
  const run = tts.model;
  tts.model = async (inputs) => {
    const output = await run(inputs);
    durations = Array.from(output.durations.data, Number);
    return output;
  };
  const ids = (text) => tts.tokenizer(text, { truncation: true }).input_ids;

  return {
    /** The phonetic symbols for a text, and where its second half begins in them. */
    sounds: (first, second) => pronounce(first, second, (text) => phonemize(text, "en-us")),

    /** Speaks the symbols. cutAt is the sample where the second half begins. */
    async speak({ sounds, cut }, voice) {
      const { audio, sampling_rate: rate } = await tts.generate_from_ids(ids(sounds), { voice });
      if (!audio.length || !audio.every(Number.isFinite)) throw new Error("The voice made no usable sound.");
      // Symbols before the second half, including the start marker but not the end marker.
      const before = ids(sounds.slice(0, cut)).dims.at(-1) - 1;
      const steps = durations.slice(0, before).reduce((sum, n) => sum + n, 0);
      return { audio, rate, cutAt: cut < sounds.length ? Math.min(steps * SAMPLES_PER_STEP, audio.length) : audio.length };
    },
  };
}
