# Luke Memorizer: project brief for Claude Code

## 1. Who and why
Reagan is memorizing the Gospel of Luke in the NIV, about one chapter per month, and has finished chapters 1-8. His problem is retention: earlier chapters fade because he doesn't spend enough time with the text. He wants a web app he will WANT to open many times a day, for example on a work break. Engaging and mentally stimulating, not points-and-streaks gamification. Time with the text is the point. (Update, 2026-12-18: Reagan asked for a daily streak and a minute counter with a goal of 15 minutes a day. Still no points.)

Reagan is a developer (FlutterFlow, WordPress, Firebase, AWS). Be direct, concise, and offer options on real decisions.

## 2. Current state (v1, in `legacy/luke-memorizer-v1.html`)
A single-file vanilla JS app, hosted on Netlify, used from desktop Chrome and Android Chrome.

- Pick a chapter. The NIV text loads but stays hidden as blanks.
- Tap the mic and recite. Each correct word is revealed. A wrong word stops the reveal until the next word is right. A "Skip word" button exists.
- Text comes from scripture.api.bible: find the NIV in `/bibles`, then `/bibles/{id}/books/LUK/chapters`, then `/bibles/{id}/chapters/{chapterId}` with `content-type=text` and notes, titles, chapter numbers and verse numbers all set to false.
- The API key is hardcoded in the hosted HTML (`HARDCODED_KEY`). That is a known weakness. See section 5.

## 3. Known problems and lessons from v1
**Speech recognition is frustrating (top priority).** Reagan often repeats a word many times and it is never recognized, then he has to skip. Cause: the app uses only the top Web Speech result and requires an exact match. Fixes to build:
- Use `rec.maxAlternatives` (about 5) and accept a match against ANY alternative.
- Fuzzy-match longer words (edit distance 1 for words of 5+ letters). Keep short words strict.
- Normalize numbers ("2" and "two"), and handle apostrophes, hyphens, and homophones (for example "to/too/two").
- After 2 misses on the same word, show its first letter. After 3, offer a one-tap "I said it" or skip.
- Consider a quiet "tap the word to accept it" fallback.

**Lessons already learned (do not relearn these):**
1. Never rebuild the DOM (`innerHTML`) on each recognized word. It resets the text box scroll. v1 updates individual word spans by id and only nudges scroll when the cursor passes the bottom edge.
2. Word spans must be joined with a space character or the line never wraps.
3. Interim speech results oscillate ("said" then "sai"). Never un-reveal a word. Clamp progress with `Math.max`, and clear stale text when a span becomes the cursor.
4. `onend` fires on its own. Auto-restart recognition while the user considers it "listening". Stopping must also update the UI.
5. Web Speech needs Chrome (desktop or Android) and a secure context. It does not work from `file://`, does not work in the Claude app iframe, and is unsupported in iOS Safari. Serving over https (Netlify) or localhost fixes the permission prompts.

## 4. Planned features (in order)
**Step 1: structure.** Multi-page app with a home menu. Separate files per page, shared modules for data and speech. Cache Luke's text and headings as static JSON (see section 5).

**Step 2: Passage order page (drag and drop).**
- Left: chapters 1-8 (data-driven so more chapters are easy to add), each with empty ordered slots, one per passage heading in that chapter. Right: a shuffled pool of passage headings.
- Headings must match the NIV section headings in Reagan's paper Bible verbatim (for example "Jesus Heals a Man With Leprosy"). Try `include-titles=true` on the chapter endpoint. VERIFY against the real response and show Reagan the headings for one chapter before building on them. If they differ from his Bible, the fallback is a one-time paste of the correct list into a JSON file.
- Works with mouse drag AND touch (tap a heading, then tap a slot). Native HTML5 drag-and-drop is poor on touch, so use pointer events or a small library.
- Modes: (a) order the headings within one chapter; (b) whole book: place each heading in its chapter, then order it; (c) flashcard: show a heading, ask "which chapter?".
- Check answers on submit, not on every drop. Missed headings come back more often. Show verse ranges only after a correct placement.

**Step 3: Daily mixed review.** The home page serves a short round (about 2 minutes) mixing all memorized chapters, weighted toward what Reagan misses most. One tap to start.

**Step 4: First-letter mode.** Show "I t b w t W" style first-letter cues and recite from them (typed, tapped, or spoken). Works where he can't speak aloud and avoids speech-recognition pain.

**Step 5: more games (pick up later):** "What comes next?" (a verse, then choose the next one from 4 options with nearby verses as distractors); fill in the blanks with a rising blank count; scrambled verse order; a journey map (a vertical path with each passage a stop that fills in as it is mastered, no points or streaks); listening mode (text-to-speech reads a verse, pauses mid-sentence, Reagan finishes it).

## 5. Architecture decisions to make early
- **Data:** fetch Luke once with a script (`scripts/fetch-luke.mjs`) that reads the API key from `.env` and writes `data/luke.json` (chapters, headings, verses with numbers and ranges, words). The app then loads static JSON and the key never ships to the browser. Confirm scripture.api.bible's terms allow caching text for a personal-use app. Do not publish the data in a way that redistributes NIV text publicly. If that is a concern, keep the repo private and the Netlify site unlisted.
- **Progress storage:** per-device `localStorage` (which items are missed, last reviewed) to start. Sync across his phone and desktop is a nice-to-have (Firebase is an option he knows).
- **Stack:** static site on Netlify. Vanilla JS modules are fine. Don't add a framework unless the pages demand it.
- **Mobile first:** he often uses it on his phone (Android Chrome).

## 6. Security note
The API key Reagan used in v1 was pasted into a chat earlier in this project's history and also lives in the hosted v1 file. Rotate the key at scripture.api.bible before starting, and keep the new one only in `.env` and Netlify environment variables.

## 7. First tasks for Claude Code
1. Read `legacy/luke-memorizer-v1.html` to understand the working speech and reveal logic.
2. Create the project structure, `.env.example`, and the fetch script. Run it against the real API and show Reagan one chapter's headings to verify they match his NIV paper Bible.
3. Build the home menu, port the recitation page (with the speech-matching improvements), then the passage order page.
4. Commit in small steps and set up Netlify deploys from the GitHub repo.
