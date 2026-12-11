import { test } from "node:test";
import assert from "node:assert/strict";
import { grade } from "../lib/gradeFlow.mjs";

const theory = { day: 5, date: "2026-12-11", track: "system-design", type: "theory", title: "CAP", question: "Explain CAP", rubric: "partitions", className: null };
const code = { day: 5, date: "2026-12-11", track: "algorithms", type: "code", title: "Add", question: "Add ints", rubric: null, className: "Adder" };
const entry = (pending) => ({ day: 5, date: pending.date, track: pending.track, subtopic: "x", round: 1, type: pending.type, status: "open", passedOn: null });
const README = "# R\n<!-- stats:start -->\nold\n<!-- stats:end -->\n";
const LONG_ANSWER = "CAP says a distributed store cannot give consistency, availability and partition tolerance together.";

function makeDeps(pending, { score = 8, passed = true, output = "boom", blankOk = false } = {}) {
  return {
    readPending: async () => pending,
    readHistory: async () => [entry(pending)],
    readReadme: async () => README,
    gradeTheory: async () => ({ score, feedback: "Good" }),
    runTests: async () => ({ passed, output }),
    checkBlank: async () => blankOk,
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
const quizPending = { day: 5, date: "2026-12-11", track: "spring-boot", type: "quiz", title: "Beans", questions: [choiceQ("A"), choiceQ("B"), choiceQ("C"), blankQ, blankQ] };

test("quiz with 3 of 5 fails and names the wrong numbers without answers", async () => {
  const r = await run(quizPending, "1 A\n2 B\n3 D\n4 @Bean\n5 nope");
  assert.equal(r.status, "fail");
  assert.deepEqual(r.writes, []);
  assert.match(r.reply, /Score: 3\/5\. Wrong: 3, 5/);
});

test("quiz with 4 of 5 passes, writes the answer file and explains", async () => {
  const r = await run(quizPending, "1 a\n2 B\n3 C\n4 bean\n5 nope");
  assert.equal(r.status, "pass");
  assert.match(r.reply, /Passed ✅/);
  assert.match(r.reply, /Score: 4\/5/);
  assert.equal(historyOf(r)[0].status, "passed");
  assert.ok(r.writes.some((w) => w.path.startsWith("answers/") && w.content.includes("Correct: `@Bean`")));
});

test("quiz blank falls back to Claude when text does not match", async () => {
  const r = await run(quizPending, "1 A\n2 B\n3 C\n4 a bean annotation\n5 x", makeDeps(quizPending, { blankOk: true }));
  assert.equal(r.status, "pass");
});
