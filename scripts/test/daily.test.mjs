import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, access, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { runDaily } from "../daily.mjs";

const MONDAY = new Date("2026-12-14T07:00:00Z");

const choice = { kind: "choice", prompt: "p", choices: ["a", "b", "c", "d"], answer: "A", accepted: [], explanation: "e" };
const blank = { kind: "blank", prompt: "x = ____;", choices: null, answer: "1", accepted: [], explanation: "e" };
const quiz = { title: "Add numbers", summary: "Sum", questions: [choice, choice, blank] };

function fakeClient({ failLesson = false, question = quiz, parses = [question] } = {}) {
  const outputs = [...parses];
  return {
    beta: {
      messages: {
        create: async () => {
          if (failLesson) throw new Error("boom");
          return { stop_reason: "end_turn", content: [{ type: "text", text: "# Lesson\n" }] };
        },
      },
    },
    messages: { parse: async () => ({ stop_reason: "end_turn", parsed_output: outputs.length > 1 ? outputs.shift() : outputs[0] }) },
  };
}

async function tempRepo() {
  const repoRoot = await mkdtemp(path.join(os.tmpdir(), "daily-repo-"));
  await mkdir(path.join(repoRoot, ".daily"));
  await writeFile(path.join(repoRoot, ".daily/history.json"), "[]\n");
  await writeFile(path.join(repoRoot, "topics.yml"), "spring-boot:\n  - auto-configuration\n  - starters\n");
  const tempDir = await mkdtemp(path.join(os.tmpdir(), "daily-tmp-"));
  return { repoRoot, tempDir };
}

const deps = { now: MONDAY, check: async () => null, render: async (_source, file) => writeFile(file, "PNG"), fetchNews: async () => [], repository: "me/learn" };

test("runDaily writes lesson, quiz, history and issue files", async () => {
  const { repoRoot, tempDir } = await tempRepo();
  await runDaily({ ...deps, client: fakeClient(), repoRoot, tempDir });
  const read = (file) => readFile(path.join(repoRoot, file), "utf8");

  assert.equal(await read("lessons/spring-boot/day-001-auto-configuration.md"), "# Lesson\n");
  const question = JSON.parse(await read(".daily/pending/day-001/question.json"));
  assert.deepEqual(
    { day: question.day, date: question.date, track: question.track, subtopic: question.subtopic, round: question.round, type: question.type },
    { day: 1, date: "2026-12-14", track: "spring-boot", subtopic: "auto-configuration", round: 1, type: "quiz" },
  );
  assert.equal(question.questions.length, 3);
  const history = JSON.parse(await read(".daily/history.json"));
  assert.equal(history.length, 1);
  assert.equal(history[0].status, "open");
  assert.equal(await readFile(path.join(tempDir, "issue-1-title.txt"), "utf8"), "Day 001 · Spring Boot · Add numbers");
  const body = await readFile(path.join(tempDir, "issue-1-body.md"), "utf8");
  assert.ok(body.includes("https://github.com/me/learn/blob/main/lessons/spring-boot/day-001-auto-configuration.md"));
  assert.ok(body.includes("### Question 1 of 3 · Easy"));
});

test("a Claude failure leaves history unchanged and writes nothing", async () => {
  const { repoRoot, tempDir } = await tempRepo();
  await assert.rejects(runDaily({ ...deps, client: fakeClient({ failLesson: true }), repoRoot, tempDir }), /boom/);
  assert.equal(await readFile(path.join(repoRoot, ".daily/history.json"), "utf8"), "[]\n");
  await assert.rejects(access(path.join(tempDir, "issue-1-title.txt")));
});

test("due review items are appended after the 3 new questions", async () => {
  const { repoRoot, tempDir } = await tempRepo();
  const reviewQ = { kind: "choice", prompt: "old", choices: ["a", "b", "c", "d"], answer: "B", accepted: [], explanation: "e" };
  await writeFile(path.join(repoRoot, ".daily/review.json"), JSON.stringify([{ id: "d1q2", fromDay: 1, track: "kafka", question: reviewQ, dueDate: "2026-12-14", stage: 1 }]));
  await runDaily({ ...deps, client: fakeClient(), repoRoot, tempDir });
  const question = JSON.parse(await readFile(path.join(repoRoot, ".daily/pending/day-001/question.json"), "utf8"));
  assert.equal(question.questions.length, 4);
  assert.deepEqual([question.questions[3].reviewId, question.questions[3].fromDay, question.questions[3].prompt], ["d1q2", 1, "old"]);
});

const SUNDAY = new Date("2026-12-20T09:00:00Z");
const weekTracks = ["spring-boot", "data-structures", "algorithms", "system-design", "design-patterns", "microservices"];
const recapQuiz = {
  title: "Week 51",
  summary: "Your week",
  questions: [1, 2, 3, 4, 5].map((n) => ({ ...choice, prompt: `r${n}`, fromDay: n })),
};

async function weekRepo() {
  const { repoRoot, tempDir } = await tempRepo();
  await writeFile(path.join(repoRoot, "topics.yml"), "kafka:\n  - producers\n");
  const history = weekTracks.map((track, i) => ({ day: i + 1, date: `2026-12-${14 + i}`, track, subtopic: "topic", round: 1, type: "quiz", status: "passed", passedOn: null, misses: i === 2 ? 2 : 0 }));
  await writeFile(path.join(repoRoot, ".daily/history.json"), JSON.stringify(history));
  for (const e of history) {
    await mkdir(path.join(repoRoot, "lessons", e.track), { recursive: true });
    await writeFile(path.join(repoRoot, `lessons/${e.track}/day-00${e.day}-topic.md`), `# Lesson ${e.day}`);
  }
  return { repoRoot, tempDir };
}

test("Sunday creates the Kafka day then a recap day with two Issue files", async () => {
  const { repoRoot, tempDir } = await weekRepo();
  await runDaily({ ...deps, now: SUNDAY, client: fakeClient({ parses: [quiz, recapQuiz] }), repoRoot, tempDir });
  const history = JSON.parse(await readFile(path.join(repoRoot, ".daily/history.json"), "utf8"));
  assert.deepEqual(history.slice(-2).map((e) => [e.day, e.track, e.type]), [[7, "kafka", "quiz"], [8, "weekly-recap", "quiz"]]);
  assert.equal(await readFile(path.join(tempDir, "issue-1-title.txt"), "utf8"), "Day 007 · Kafka · Add numbers");
  assert.equal(await readFile(path.join(tempDir, "issue-2-title.txt"), "utf8"), "Day 008 · Weekly Recap · Week 51");
  const body = await readFile(path.join(tempDir, "issue-2-body.md"), "utf8");
  assert.ok(body.includes("Passed: 6") && body.includes("Weakest track: Algorithms"));
  assert.ok(body.includes("### Question 1 of 5"));
  const recap = JSON.parse(await readFile(path.join(repoRoot, ".daily/pending/day-008/question.json"), "utf8"));
  assert.deepEqual([recap.questions.length, recap.questions[2].fromDay, recap.questions[2].track], [5, 3, "algorithms"]);
});

test("no recap when the week is empty", async () => {
  const { repoRoot, tempDir } = await tempRepo();
  await writeFile(path.join(repoRoot, "topics.yml"), "kafka:\n  - producers\n");
  await runDaily({ ...deps, now: SUNDAY, client: fakeClient(), repoRoot, tempDir });
  await assert.rejects(access(path.join(tempDir, "issue-2-title.txt")));
  assert.equal(JSON.parse(await readFile(path.join(repoRoot, ".daily/history.json"), "utf8")).length, 1);
});
