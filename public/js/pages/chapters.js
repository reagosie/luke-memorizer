import { passageKey, pickWeighted } from "../progress.js";
import { chapterQuestion } from "../questions.js";
import { runQuiz } from "../quiz.js";
import { knownText, startPage } from "../ui.js";

startPage("Which chapter?", (main) => {
  const { known, passages } = knownText();
  runQuiz(main, () => pickWeighted(passages, passageKey, 10).map((p) => chapterQuestion(p, known)));
});
