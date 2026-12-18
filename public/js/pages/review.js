// The short daily review: mixed questions, weighted toward what was missed.
import { passageKey, pickWeighted, verseKey } from "../progress.js";
import { chapterQuestion, missingWordQuestion, nextPassageQuestion, nextVerseQuestion, shuffle } from "../questions.js";
import { runQuiz } from "../quiz.js";
import { knownText, startPage } from "../ui.js";

startPage("Short review", (main) => {
  const { known, verses, passages } = knownText();
  runQuiz(main, () => {
    // Each question tests the verse or passage picked here, so the weights follow the misses.
    const v = pickWeighted(verses.slice(1), verseKey, 6);
    const p = pickWeighted(passages.slice(1), passageKey, 4);
    return shuffle([
      ...v.slice(0, 3).map((x) => nextVerseQuestion(verses, verses.indexOf(x) - 1)),
      ...v.slice(3).map((x) => missingWordQuestion(verses, verses.indexOf(x))),
      ...p.slice(0, 2).map((x) => nextPassageQuestion(passages, passages.indexOf(x) - 1)),
      ...p.slice(2).map((x) => chapterQuestion(x, known)),
    ]);
  });
});
