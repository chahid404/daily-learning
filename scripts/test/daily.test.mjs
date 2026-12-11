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

function fakeClient({ failLesson = false, question = quiz } = {}) {
  return {
    beta: {
      messages: {
        create: async () => {
          if (failLesson) throw new Error("boom");
          return { stop_reason: "end_turn", content: [{ type: "text", text: "# Lesson\n" }] };
        },
      },
    },
    messages: { parse: async () => ({ stop_reason: "end_turn", parsed_output: question }) },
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
  assert.equal(await readFile(path.join(tempDir, "issue-title.txt"), "utf8"), "Day 001 · Spring Boot · Add numbers");
  const body = await readFile(path.join(tempDir, "issue-body.md"), "utf8");
  assert.ok(body.includes("https://github.com/me/learn/blob/main/lessons/spring-boot/day-001-auto-configuration.md"));
  assert.ok(body.includes("### Question 1 of 3 · Easy"));
});

test("a Claude failure leaves history unchanged and writes nothing", async () => {
  const { repoRoot, tempDir } = await tempRepo();
  await assert.rejects(runDaily({ ...deps, client: fakeClient({ failLesson: true }), repoRoot, tempDir }), /boom/);
  assert.equal(await readFile(path.join(repoRoot, ".daily/history.json"), "utf8"), "[]\n");
  await assert.rejects(access(path.join(tempDir, "issue-title.txt")));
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
