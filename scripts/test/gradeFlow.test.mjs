import { test } from "node:test";
import assert from "node:assert/strict";
import { grade } from "../lib/gradeFlow.mjs";

const theory = { day: 5, date: "2026-12-11", track: "system-design", type: "theory", title: "CAP", question: "Explain CAP", rubric: "partitions", className: null };
const code = { day: 5, date: "2026-12-11", track: "algorithms", type: "code", title: "Add", question: "Add ints", rubric: null, className: "Adder" };
const entry = (pending) => ({ day: 5, date: pending.date, track: pending.track, subtopic: "x", round: 1, type: pending.type, status: "open", passedOn: null });
const README = "# R\n<!-- stats:start -->\nold\n<!-- stats:end -->\n";
const LONG_ANSWER = "CAP says a distributed store cannot give consistency, availability and partition tolerance together.";

function makeDeps(pending, { score = 8, passed = true, output = "boom", blankOk = false, state = {} } = {}) {
  return {
    readPending: async () => pending,
    readHistory: async () => [entry(pending)],
    readReadme: async () => README,
    gradeTheory: async () => ({ score, feedback: "Good" }),
    runTests: async () => ({ passed, output }),
    checkBlank: async () => blankOk,
    readQuizState: async () => state,
    readReview: async () => [],
  };
}
const run = (pending, body, deps, today = pending.date) => grade({ day: 5, body, today, deps: deps ?? makeDeps(pending) });
const historyOf = (r) => JSON.parse(r.writes.find((w) => w.path === ".daily/history.json").content);

test("theory score 6 fails and writes nothing", async () => {
  const r = await run(theory, LONG_ANSWER, makeDeps(theory, { score: 6 }));
  assert.equal(r.status, "fail");
  assert.deepEqual(r.writes, []);
  assert.match(r.reply, /6\/10/);
});

test("theory score 7 passes with answer file, history and README stats", async () => {
  const r = await run(theory, LONG_ANSWER, makeDeps(theory, { score: 7 }));
  assert.equal(r.status, "pass");
  assert.ok(r.writes.some((w) => w.path === "answers/2026/12/day-005-system-design.md" && w.content.includes(LONG_ANSWER)));
  assert.deepEqual([historyOf(r)[0].status, historyOf(r)[0].passedOn], ["passed", "2026-12-11"]);
  assert.match(r.writes.find((w) => w.path === "README.md").content, /Days passed: 1/);
  assert.match(r.reply, /^Passed ✅ \(streak 1\)/);
});

test("code with failing tests fails with output and no source write", async () => {
  const r = await run(code, "```java\nint add(int a,int b){return 0;}\n```", makeDeps(code, { passed: false, output: "expected 3" }));
  assert.equal(r.status, "fail");
  assert.match(r.reply, /```text\nexpected 3\n```/);
  assert.deepEqual(r.writes, []);
});

test("code passing writes source, moves the test and links source in answer", async () => {
  const r = await run(code, "```java\nint add(int a,int b){return a+b;}\n```");
  assert.equal(r.status, "pass");
  assert.ok(r.writes.some((w) => w.path === "src/main/java/daily/day005/Adder.java"));
  assert.deepEqual(r.moves, [{ from: ".daily/pending/day-005/AdderTest.java", to: "src/test/java/daily/day005/AdderTest.java" }]);
  assert.match(r.writes.find((w) => w.path.startsWith("answers/")).content, /src\/main\/java\/daily\/day005\/Adder\.java/);
});

test("/skip records skipped without an answer file", async () => {
  const r = await run(theory, "/skip");
  assert.equal(r.status, "skip");
  assert.equal(r.reply, "Skipped.");
  assert.equal(historyOf(r)[0].status, "skipped");
  assert.ok(!r.writes.some((w) => w.path.startsWith("answers/")));
});

test("missing java block is invalid with no writes", async () => {
  const r = await run(code, "here you go: return a+b");
  assert.equal(r.status, "invalid");
  assert.deepEqual(r.writes, []);
});

test("unknown day is invalid", async () => {
  const r = await grade({ day: 9, body: "x", today: "2026-12-11", deps: { readPending: async () => null } });
  assert.deepEqual([r.status, r.reply], ["invalid", "This day is already closed or unknown."]);
});

test("late pass records today's date and does not extend the streak", async () => {
  const r = await run(theory, LONG_ANSWER, makeDeps({ ...theory, date: "2026-12-10" }), "2026-12-12");
  assert.equal(historyOf(r)[0].passedOn, "2026-12-12");
  assert.match(r.reply, /streak 0/);
});

const choiceQ = (answer) => ({ kind: "choice", prompt: "p", choices: ["a", "b", "c", "d"], answer, accepted: [], explanation: "why" });
const blankQ = { kind: "blank", prompt: "x ____", choices: null, answer: "@Bean", accepted: ["Bean"], explanation: "why" };
const quizPending = { day: 5, date: "2026-12-11", track: "spring-boot", type: "quiz", title: "Beans", questions: [choiceQ("A"), choiceQ("B"), blankQ] };

const stateOf = (r) => JSON.parse(r.writes.find((w) => w.path.endsWith("answers.json")).content);
const at = (results) => makeDeps(quizPending, { state: { results } });
const correct = (given, missed = false) => ({ status: "correct", given, missed });
const skippedR = { status: "skipped", given: null, missed: true };
const reviewOf = (r) => JSON.parse(r.writes.find((w) => w.path === ".daily/review.json").content);

test("right answer to question 1 saves it and sends question 2", async () => {
  const r = await run(quizPending, "a");
  assert.equal(r.status, "partial");
  assert.match(r.reply, /\*\*1\.\*\* ✅ Correct\. why/);
  assert.match(r.reply, /### Question 2 of 3 · Medium/);
  assert.deepEqual(stateOf(r), { results: [correct("a")] });
});

test("first wrong answer saves missed and returns missed", async () => {
  const r = await run(quizPending, "C");
  assert.equal(r.status, "missed");
  assert.match(r.reply, /❌ Not quite\. Try again, or reply `skip`/);
  assert.deepEqual(stateOf(r), { results: [], missed: true });
});

test("second wrong answer writes nothing", async () => {
  const r = await run(quizPending, "C", makeDeps(quizPending, { state: { results: [], missed: true } }));
  assert.equal(r.status, "fail");
  assert.deepEqual(r.writes, []);
});

test("right answer after a miss records missed true and clears the flag", async () => {
  const r = await run(quizPending, "A", makeDeps(quizPending, { state: { results: [], missed: true } }));
  assert.deepEqual(stateOf(r), { results: [correct("A", true)] });
});

test("finishing a day writes review.json and misses in history", async () => {
  const r = await run(quizPending, "skip", at([correct("A"), correct("B")]));
  assert.equal(r.status, "pass");
  assert.equal(historyOf(r)[0].misses, 1);
  assert.deepEqual(reviewOf(r).map((i) => [i.id, i.dueDate, i.stage]), [["d5q3", "2026-12-14", 1]]);
});

test("old state without missed still finishes", async () => {
  const r = await run(quizPending, "bean", makeDeps(quizPending, { state: { results: [{ status: "correct", given: "A" }, { status: "correct", given: "B" }] } }));
  assert.equal(r.status, "pass");
  assert.equal(historyOf(r)[0].misses, 0);
});

test("/skip on a quiz writes no review file", async () => {
  const r = await run(quizPending, "/skip");
  assert.ok(!r.writes.some((w) => w.path === ".daily/review.json"));
});

test("a non-letter reply to a choice question is invalid", async () => {
  assert.equal((await run(quizPending, "maybe")).status, "invalid");
});

test("skip shows the answer and explanation, then the next question", async () => {
  const r = await run(quizPending, "skip", at([correct("A")]));
  assert.equal(r.status, "partial");
  assert.match(r.reply, /\*\*2\.\*\* ⏭️ Skipped\. The answer is `B`\. why/);
  assert.match(r.reply, /### Question 3 of 3 · Hard/);
  assert.deepEqual(stateOf(r).results[1], skippedR);
});

test("a number prefix for the current question is ignored", async () => {
  assert.equal((await run(quizPending, "2 B", at([correct("A")]))).status, "partial");
});

test("last right answer finishes the day as passed with a review file", async () => {
  const r = await run(quizPending, "bean", at([correct("A"), skippedR]));
  assert.equal(r.status, "pass");
  assert.match(r.reply, /Done ✅ \(streak \d+\) · 2\/3 correct/);
  assert.equal(historyOf(r)[0].status, "passed");
  const review = r.writes.find((w) => w.path.startsWith("answers/")).content;
  assert.ok(review.includes("⏭️ Skipped") && review.includes("✅ `bean`") && review.includes("Answer: `@Bean`"));
});

test("skipping every question closes the day as skipped", async () => {
  const r = await run(quizPending, "skip", at([skippedR, skippedR]));
  assert.equal(r.status, "skip");
  assert.equal(historyOf(r)[0].status, "skipped");
});

test("quiz blank falls back to Claude when text does not match", async () => {
  const deps = makeDeps(quizPending, { blankOk: true, state: { results: [correct("A"), correct("B")] } });
  assert.equal((await run(quizPending, "a bean annotation", deps)).status, "pass");
});

test("/skip on a quiz skips the day", async () => {
  assert.equal((await run(quizPending, "/skip")).status, "skip");
});

const whyDeps = (results) => {
  const calls = [];
  const deps = {
    ...at(results),
    explainWhy: async (input) => (calls.push(input), "Because of X."),
    readLesson: async (day) => `LESSON ${day}`,
  };
  return { deps, calls };
};

test("why targets the last done question and writes nothing", async () => {
  const { deps, calls } = whyDeps([correct("A")]);
  const r = await run(quizPending, "/why", deps);
  assert.deepEqual([r.status, r.reply, r.writes], ["why", "Because of X.", []]);
  assert.deepEqual(calls[0], { question: choiceQ("A"), answer: "A", explanation: "why", revealed: true, ask: "", lesson: "LESSON 5" });
});

test("why before answering hides the answer", async () => {
  const { deps, calls } = whyDeps([]);
  await run(quizPending, "/why 2 what is B", deps);
  assert.deepEqual(calls[0], { question: choiceQ("B"), answer: null, explanation: null, revealed: false, ask: "what is B", lesson: "LESSON 5" });
});

test("why on a review question reads its source lesson", async () => {
  const pending = { ...quizPending, questions: [...quizPending.questions, { ...choiceQ("C"), reviewId: "d2q1", fromDay: 2 }] };
  const { deps, calls } = whyDeps([]);
  deps.readPending = async () => pending;
  await run(pending, "/why 4", deps);
  assert.equal(calls[0].lesson, "LESSON 2");
});

test("why on a non-quiz day replies quiz days only", async () => {
  const r = await run(theory, "/why");
  assert.deepEqual([r.status, r.reply], ["why", "`/why` works on quiz days only."]);
});

const explainQ = { kind: "explain", prompt: "Explain X", choices: null, answer: "", accepted: [], explanation: "e", rubric: "r", modelAnswer: "M" };
const explainPending = { ...quizPending, questions: [choiceQ("A"), choiceQ("B"), explainQ] };
const explainDeps = (score, state = { results: [correct("A"), correct("B")] }) => {
  const calls = [];
  const deps = { ...makeDeps(explainPending, { state }), gradeTheory: async (input) => (calls.push(input), { score, feedback: "Say more about Z." }) };
  return { deps, calls };
};

test("explain uses the full reply", async () => {
  const { deps, calls } = explainDeps(8);
  const r = await run(explainPending, "A.\nB.", deps);
  assert.equal(r.status, "pass");
  assert.deepEqual(calls[0], { question: "Explain X", rubric: "r", answer: "A.\nB." });
});

test("explain under 7 shows score and hint, not the model answer", async () => {
  const { deps } = explainDeps(6);
  const r = await run(explainPending, "A short answer.", deps);
  assert.equal(r.status, "missed");
  assert.match(r.reply, /❌ Score: 6\/10\. Hint: Say more about Z\./);
  assert.ok(!r.reply.includes("M"));
});

test("skip on explain shows the model answer", async () => {
  const { deps } = explainDeps(0);
  const r = await run(explainPending, "skip", deps);
  assert.match(r.reply, /⏭️ Skipped\. A good answer: M/);
  assert.ok(r.writes.find((w) => w.path.startsWith("answers/")).content.includes("Answer: M"));
});
