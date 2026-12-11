import { blankMatches, choiceLetter, parseAnswer, sourceFile } from "./answer.mjs";
import { quizQuestion } from "./issue.mjs";
import { REVIEW_FILE, updateReview } from "./review.mjs";
import { answerPath, computeStreak, pad3, pendingDir, renderStats, replaceStats } from "./repoFiles.mjs";

const PASS_SCORE = 7;
const HISTORY_FILE = ".daily/history.json";
const README_FILE = "README.md";

const result = (status, reply, writes = [], moves = []) => ({ status, reply, writes, moves });
const toJson = (value) => JSON.stringify(value, null, 2) + "\n";

const answerMarkdown = (pending, ...sections) =>
  [`# Day ${pad3(pending.day)} · ${pending.title}`, `## Question\n\n${pending.question}`, ...sections].join("\n\n") + "\n";

async function why(day, pending, { number, text }, deps) {
  if (pending.type !== "quiz") return result("why", "`/why` works on quiz days only.");
  const { results = [] } = await deps.readQuizState(day);
  const { questions } = pending;
  const index = number >= 1 && number <= questions.length ? number - 1 : Math.max(0, results.length - 1);
  const question = questions[index];
  const revealed = index < results.length;
  const reply = await deps.explainWhy({
    question,
    answer: revealed ? question.answer : null,
    explanation: revealed ? question.explanation : null,
    revealed,
    ask: text,
    lesson: await deps.readLesson(question.fromDay ?? day),
  });
  return result("why", reply);
}

export async function grade({ day, body, today, deps }) {
  const pending = await deps.readPending(day);
  if (!pending) return result("invalid", "This day is already closed or unknown.");

  const answer = parseAnswer(body, pending.type);
  if (answer.kind === "invalid") return result("invalid", answer.reason);
  if (answer.kind === "why") return why(day, pending, answer, deps);

  const history = await deps.readHistory();
  const finish = async (status, extraWrites, moves, reply, detail = "", entryFields = {}) => {
    const updated = history.map((entry) =>
      entry.day === day ? { ...entry, ...entryFields, status, passedOn: status === "passed" ? today : null } : entry,
    );
    const writes = [...extraWrites, { path: HISTORY_FILE, content: toJson(updated) }];
    if (status === "passed") {
      const readme = replaceStats(await deps.readReadme(), renderStats(updated, today));
      writes.push({ path: README_FILE, content: readme });
      reply += ` (streak ${computeStreak(updated, today)})${detail}`;
    }
    return result(status === "passed" ? "pass" : "skip", reply, writes, moves);
  };

  if (answer.kind === "skip") return finish("skipped", [], [], "Skipped.");

  const answerFile = answerPath(pending.date, day, pending.track);
  if (answer.kind === "quiz") {
    const { questions } = pending;
    const state = await deps.readQuizState(day);
    const missedBefore = state.missed === true;
    const results = [...(state.results ?? [])];
    const index = results.length;
    const item = questions[index];
    const n = index + 1;
    const text = answer.text.replace(new RegExp(`^q?${n}\\s*[.):=-]?\\s+`, "i"), "");
    const save = (value) => ({ path: `${pendingDir(day)}/answers.json`, content: toJson(value) });

    let line;
    if (/^skip$/i.test(text)) {
      results.push({ status: "skipped", given: null, missed: true });
      line =
        item.kind === "explain"
          ? `**${n}.** ⏭️ Skipped. A good answer: ${item.modelAnswer}`
          : `**${n}.** ⏭️ Skipped. The answer is \`${item.answer}\`. ${item.explanation}`;
    } else {
      if (item.kind === "choice" && !choiceLetter(text)) return result("invalid", "Reply with A, B, C or D, or `skip`.");
      let wrongReply = `**${n}.** ❌ Not quite. Try again, or reply \`skip\` to see the answer.`;
      let correct;
      if (item.kind === "choice") correct = choiceLetter(text) === item.answer;
      else if (item.kind === "explain") {
        const { score, feedback } = await deps.gradeTheory({ question: item.prompt, rubric: item.rubric, answer: answer.full });
        correct = score >= PASS_SCORE;
        wrongReply = `**${n}.** ❌ Score: ${score}/10. Hint: ${feedback} Try again, or reply \`skip\` to see a good answer.`;
      } else correct = blankMatches(text, item) || (await deps.checkBlank({ prompt: item.prompt, expected: item.answer, answer: text }));
      if (!correct) {
        const reply = wrongReply;
        return missedBefore ? result("fail", reply) : result("missed", reply, [save({ results, missed: true })]);
      }
      results.push({ status: "correct", given: text, missed: missedBefore });
      line = `**${n}.** ✅ Correct. ${item.explanation}`;
    }

    if (results.length < questions.length) {
      return result("partial", `${line}\n\n${quizQuestion(questions, results.length)}`, [save({ results })]);
    }
    const correctCount = results.filter((r) => r.status === "correct").length;
    const misses = results.filter((r) => r.missed === true).length;
    const reviewWrite = {
      path: REVIEW_FILE,
      content: toJson(updateReview(await deps.readReview(), { day, date: today, track: pending.track, questions, results })),
    };
    if (!correctCount) return finish("skipped", [reviewWrite], [], `${line}\n\nAll questions skipped. Day closed.`, "", { misses });
    const review = questions.map((q, i) => {
      const r = results[i];
      const choices = q.choices ? q.choices.map((c, j) => `- **${"ABCD"[j]}.** ${c}`).join("\n") + "\n\n" : "";
      const outcome = r.status === "correct" ? `✅ \`${r.given}\`` : "⏭️ Skipped";
      const expected = q.kind === "explain" ? q.modelAnswer : `\`${q.answer}\``;
      return `### ${i + 1}. ${outcome}\n\n${q.prompt}\n\n${choices}Answer: ${expected}\n\n${q.explanation}`;
    });
    const score = `${correctCount}/${questions.length} correct`;
    const markdown = [`# Day ${pad3(pending.day)} · ${pending.title}`, score, ...review].join("\n\n") + "\n";
    return finish("passed", [{ path: answerFile, content: markdown }, reviewWrite], [], `${line}\n\nDone ✅`, ` · ${score}`, { misses });
  }

  if (answer.kind === "code") {
    const source = sourceFile({ day, className: pending.className, code: answer.code });
    const { passed, output } = await deps.runTests({ day, className: pending.className, source });
    if (!passed) return result("fail", `Tests failed.\n\n\`\`\`text\n${output}\n\`\`\``);
    const testName = `${pending.className}Test.java`;
    const markdown = answerMarkdown(pending, `## Answer\n\n[${source.path}](../../../${source.path})`);
    return finish(
      "passed",
      [source, { path: answerFile, content: markdown }],
      [{ from: `${pendingDir(day)}/${testName}`, to: `src/test/java/daily/day${pad3(day)}/${testName}` }],
      "Passed ✅",
    );
  }

  const { score, feedback } = await deps.gradeTheory({
    question: pending.question,
    rubric: pending.rubric,
    answer: answer.text,
  });
  if (score < PASS_SCORE) return result("fail", `Score: ${score}/10\n\n${feedback}`);
  const markdown = answerMarkdown(pending, `## Answer\n\n${answer.text}`, `## Score\n\n${score}/10\n\n${feedback}`);
  return finish("passed", [{ path: answerFile, content: markdown }], [], "Passed ✅", `\n\nScore: ${score}/10\n\n${feedback}`);
}
