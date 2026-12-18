// Wraps Chrome's speech recognition.
import { noteActivity } from "./practice.js";

const Recognition = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
export const canListen = Boolean(Recognition);

const PROBLEMS = {
  "not-allowed": "The microphone is blocked. Allow it for this site in Chrome's settings.",
  "service-not-allowed": "Speech recognition is blocked on this device.",
  "audio-capture": "No microphone was found.",
  "network": "Speech recognition needs an internet connection.",
};

/**
 * onSession(): recognition started or restarted, so its result list is empty.
 * onResults(results): the full list, as Reciter.hear expects it.
 * onState(listening, problem): listening was turned on or off.
 */
export class Listener {
  constructor({ onSession, onResults, onState }) {
    Object.assign(this, { onSession, onResults, onState });
    this.rec = null;
    this.onHide = () => document.hidden && this.stop();
  }

  get listening() {
    return this.rec !== null;
  }

  start() {
    if (this.rec) return;
    if (!canListen) return this.onState(false, "Speech recognition needs Chrome.");
    const rec = new Recognition();
    Object.assign(rec, { continuous: true, interimResults: true, maxAlternatives: 5, lang: "en-US" });

    const begin = () => {
      if (this.rec !== rec) return;
      this.onSession();
      try {
        rec.start();
      } catch {
        this.stop("The microphone could not start. Try again.");
      }
    };
    rec.onresult = (e) => {
      if (this.rec !== rec) return;
      noteActivity();
      this.onResults(Array.from(e.results, (r) => ({
        isFinal: r.isFinal,
        alternatives: Array.from(r, (a) => a.transcript),
      })));
    };
    rec.onerror = (e) => {
      if (this.rec === rec && PROBLEMS[e.error]) this.stop(PROBLEMS[e.error]);
    };
    // Chrome ends by itself after a silence. Restart while the user wants to speak.
    rec.onend = () => setTimeout(begin, 200);

    this.rec = rec;
    // Without this, a hidden tab would keep restarting the microphone.
    document.addEventListener("visibilitychange", this.onHide);
    begin();
    if (this.rec === rec) this.onState(true);
  }

  stop(problem) {
    if (!this.rec) return;
    const rec = this.rec;
    this.rec = null;
    document.removeEventListener("visibilitychange", this.onHide);
    try {
      rec.abort();
    } catch { /* it had already stopped */ }
    this.onState(false, problem);
  }
}
