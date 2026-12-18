import { pickWeighted, verseKey } from "../progress.js";
import { nextVerseQuestion } from "../questions.js";
import { runQuiz } from "../quiz.js";
import { knownText, startPage } from "../ui.js";

startPage("What comes next?", (main) => {
  const { verses } = knownText();
  runQuiz(main, () => pickWeighted(verses.slice(1), verseKey, 10)
    .map((v) => nextVerseQuestion(verses, verses.indexOf(v) - 1)));
});
