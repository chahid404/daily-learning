import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, access, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { runDaily } from "../daily.mjs";

const MONDAY = new Date("2026-12-14T07:00:00Z");

const codeQuestion = {
  type: "code", title: "Add numbers", question: "Add two ints", summary: "Sum", rubric: null,
  className: "Adder", methodSignature: "int add(int a, int b)",
  junitTest: "package wrong.pkg;\n\nclass AdderTest {}\n",
};

function fakeClient({ failLesson = false, question = codeQuestion } = {}) {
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

const deps = { now: MONDAY, check: async () => null, fetchNews: async () => [], repository: "me/learn" };

test("runDaily writes lesson, question, test, history and issue files", async () => {
  const { repoRoot, tempDir } = await tempRepo();
  await runDaily({ ...deps, client: fakeClient(), repoRoot, tempDir });
  const read = (file) => readFile(path.join(repoRoot, file), "utf8");

  assert.equal(await read("lessons/spring-boot/day-001-auto-configuration.md"), "# Lesson\n");
  const question = JSON.parse(await read(".daily/pending/day-001/question.json"));
  assert.deepEqual(
    { day: question.day, date: question.date, track: question.track, subtopic: question.subtopic, round: question.round, type: question.type },
    { day: 1, date: "2026-12-14", track: "spring-boot", subtopic: "auto-configuration", round: 1, type: "code" },
  );
  assert.match(await read(".daily/pending/day-001/AdderTest.java"), /^package daily\.day001;/);
  const history = JSON.parse(await read(".daily/history.json"));
  assert.equal(history.length, 1);
  assert.equal(history[0].status, "open");
  assert.equal(await readFile(path.join(tempDir, "issue-title.txt"), "utf8"), "Day 001 · Spring Boot · Add numbers");
  const body = await readFile(path.join(tempDir, "issue-body.md"), "utf8");
  assert.ok(body.includes("https://github.com/me/learn/blob/main/lessons/spring-boot/day-001-auto-configuration.md"));
});

test("a Claude failure leaves history unchanged and writes nothing", async () => {
  const { repoRoot, tempDir } = await tempRepo();
  await assert.rejects(runDaily({ ...deps, client: fakeClient({ failLesson: true }), repoRoot, tempDir }), /boom/);
  assert.equal(await readFile(path.join(repoRoot, ".daily/history.json"), "utf8"), "[]\n");
  await assert.rejects(access(path.join(tempDir, "issue-title.txt")));
});

test("a junit test without a package line gets the daily package prepended", async () => {
  const { repoRoot, tempDir } = await tempRepo();
  const question = { ...codeQuestion, junitTest: "class AdderTest {}\n" };
  await runDaily({ ...deps, client: fakeClient({ question }), repoRoot, tempDir });
  const junit = await readFile(path.join(repoRoot, ".daily/pending/day-001/AdderTest.java"), "utf8");
  assert.equal(junit, "package daily.day001;\n\nclass AdderTest {}\n");
});
