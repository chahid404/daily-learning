import { blankMatches, choiceLetter, parseAnswer, sourceFile } from "./answer.mjs";
import { QUIZ_PASS } from "./issue.mjs";
import { answerPath, computeStreak, pad3, pendingDir, renderStats, replaceStats } from "./repoFiles.mjs";

const PASS_SCORE = 7;
const HISTORY_FILE = ".daily/history.json";
const README_FILE = "README.md";

const result = (status, reply, writes = [], moves = []) => ({ status, reply, writes, moves });
const toJson = (value) => JSON.stringify(value, null, 2) + "\n";

const answerMarkdown = (pending, ...sections) =>
  [`# Day ${pad3(pending.day)} · ${pending.title}`, `## Question\n\n${pending.question}`, ...sections].join("\n\n") + "\n";

export async function grade({ day, body, today, deps }) {
  const pending = await deps.readPending(day);
  if (!pending) return result("invalid", "This day is already closed or unknown.");

  const answer = parseAnswer(body, pending.type);
  if (answer.kind === "invalid") return result("invalid", answer.reason);

  const history = await deps.readHistory();
  const finish = async (status, extraWrites, moves, reply, detail = "") => {
    const updated = history.map((entry) =>
      entry.day === day ? { ...entry, status, passedOn: status === "passed" ? today : null } : entry,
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
    const results = [];
    for (const [index, item] of pending.questions.entries()) {
      const given = answer.answers[index];
      const correct =
        item.kind === "choice"
          ? choiceLetter(given) === item.answer
          : blankMatches(given, item) || (await deps.checkBlank({ prompt: item.prompt, expected: item.answer, answer: given }));
      results.push({ item, given, correct });
    }
    const score = results.filter((r) => r.correct).length;
    const wrong = results.flatMap((r, i) => (r.correct ? [] : [i + 1]));
    if (score < QUIZ_PASS) {
      return result("fail", `Score: ${score}/${results.length}. Wrong: ${wrong.join(", ")}. Read the lesson again and reply with all ${results.length} answers.`);
    }
    const review = results.map(({ item, given, correct }, i) =>
      `### ${i + 1}. ${correct ? "✅" : "❌"}\n\n${item.prompt}\n\n${item.choices ? item.choices.map((c, j) => `- **${"ABCD"[j]}.** ${c}`).join("\n") + "\n\n" : ""}Your answer: \`${given}\` · Correct: \`${item.answer}\`\n\n${item.explanation}`,
    );
    const markdown = [`# Day ${pad3(pending.day)} · ${pending.title}`, `Score: ${score}/${results.length}`, ...review].join("\n\n") + "\n";
    const explanations = results.map(({ item, correct }, i) => `${i + 1}. ${correct ? "✅" : "❌"} \`${item.answer}\`: ${item.explanation}`).join("\n");
    return finish("passed", [{ path: answerFile, content: markdown }], [], "Passed ✅", `\n\nScore: ${score}/${results.length}\n\n${explanations}`);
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
