import { test } from "node:test";
import assert from "node:assert/strict";
import { access, mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { runGrade } from "../grade.mjs";

const pending = { day: 3, date: "2026-12-11", track: "system-design", type: "theory", title: "CAP", question: "Explain CAP", rubric: "partitions", className: null };
const history = [{ day: 3, date: "2026-12-11", track: "system-design", subtopic: "x", round: 1, type: "theory", status: "open", passedOn: null }];
const client = { messages: { parse: async () => ({ stop_reason: "end_turn", parsed_output: { score: 9, feedback: "Good" } }) } };
const NOW = new Date("2026-12-11T10:00:00Z");
const ANSWER = "CAP says a distributed store cannot give consistency, availability and partition tolerance together.";

async function setup() {
  const repoRoot = await mkdtemp(path.join(os.tmpdir(), "grade-repo-"));
  const tempDir = await mkdtemp(path.join(os.tmpdir(), "grade-tmp-"));
  await mkdir(path.join(repoRoot, ".daily/pending/day-003"), { recursive: true });
  await writeFile(path.join(repoRoot, ".daily/pending/day-003/question.json"), JSON.stringify(pending));
  await writeFile(path.join(repoRoot, ".daily/history.json"), JSON.stringify(history));
  await writeFile(path.join(repoRoot, "README.md"), "<!-- stats:start -->\nold\n<!-- stats:end -->\n");
  return { repoRoot, tempDir };
}

test("passing theory answer writes files, commit message and removes pending", async () => {
  const { repoRoot, tempDir } = await setup();
  await runGrade({ now: NOW, body: ANSWER, title: "Day 003 · System Design · CAP", repoRoot, tempDir, client });
  assert.equal(await readFile(path.join(tempDir, "status.txt"), "utf8"), "pass");
  assert.equal(await readFile(path.join(tempDir, "commit-message.txt"), "utf8"), "learn(day 003): system-design – CAP\n");
  await access(path.join(repoRoot, "answers/2026/12/day-003-system-design.md"));
  await assert.rejects(access(path.join(repoRoot, ".daily/pending/day-003")));
});

test("unknown day replies invalid and writes no commit message", async () => {
  const { repoRoot, tempDir } = await setup();
  await runGrade({ now: NOW, body: ANSWER, title: "Day 009 · System Design · CAP", repoRoot, tempDir, client });
  assert.equal(await readFile(path.join(tempDir, "status.txt"), "utf8"), "invalid");
  await assert.rejects(access(path.join(tempDir, "commit-message.txt")));
});

test("partial quiz answer keeps pending, saves progress and a bot commit message", async () => {
  const { repoRoot, tempDir } = await setup();
  const choice = { kind: "choice", prompt: "p", choices: ["a", "b", "c", "d"], answer: "A", accepted: [], explanation: "e" };
  const quiz = { ...pending, type: "quiz", questions: [choice, choice, choice] };
  await writeFile(path.join(repoRoot, ".daily/pending/day-003/question.json"), JSON.stringify(quiz));
  await runGrade({ now: NOW, body: "A", title: "Day 003 · System Design · CAP", repoRoot, tempDir, client });
  assert.equal(await readFile(path.join(tempDir, "status.txt"), "utf8"), "partial");
  assert.equal(await readFile(path.join(tempDir, "commit-message.txt"), "utf8"), "chore(day 003): quiz progress\n");
  const state = JSON.parse(await readFile(path.join(repoRoot, ".daily/pending/day-003/answers.json"), "utf8"));
  assert.deepEqual(state, { results: [{ status: "correct", given: "A", missed: false }] });
});

test("first wrong quiz answer saves a bot progress commit", async () => {
  const { repoRoot, tempDir } = await setup();
  const choice = { kind: "choice", prompt: "p", choices: ["a", "b", "c", "d"], answer: "A", accepted: [], explanation: "e" };
  await writeFile(path.join(repoRoot, ".daily/pending/day-003/question.json"), JSON.stringify({ ...pending, type: "quiz", questions: [choice] }));
  await runGrade({ now: NOW, body: "B", title: "Day 003 · System Design · CAP", repoRoot, tempDir, client });
  assert.equal(await readFile(path.join(tempDir, "status.txt"), "utf8"), "missed");
  assert.equal(await readFile(path.join(tempDir, "commit-message.txt"), "utf8"), "chore(day 003): quiz progress\n");
  const answers = JSON.parse(await readFile(path.join(repoRoot, ".daily/pending/day-003/answers.json"), "utf8"));
  assert.deepEqual(answers, { results: [], missed: true });
  await readFile(path.join(repoRoot, ".daily/pending/day-003/question.json"), "utf8");
});
