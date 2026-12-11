import Anthropic from "@anthropic-ai/sdk";
import { copyFile, mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { checkBlank, explainWhy, gradeTheory } from "./lib/claude.mjs";
import { grade } from "./lib/gradeFlow.mjs";
import { parseDayFromTitle } from "./lib/issue.mjs";
import { runTests } from "./lib/javaRunner.mjs";
import { lessonPath, pad3, pendingDir } from "./lib/repoFiles.mjs";
import { REVIEW_FILE } from "./lib/review.mjs";
import { tunisDate } from "./lib/schedule.mjs";

const writeInRepo = async (repoRoot, file, content) => {
  const target = path.join(repoRoot, file);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, content);
};

function repoDeps(repoRoot, client) {
  const readJson = async (file) => JSON.parse(await readFile(path.join(repoRoot, file), "utf8"));
  return {
    readPending: async (day) => {
      try {
        return await readJson(`${pendingDir(day)}/question.json`);
      } catch (error) {
        if (error.code === "ENOENT") return null;
        throw error;
      }
    },
    readHistory: () => readJson(".daily/history.json"),
    readReview: () => readJson(REVIEW_FILE).catch((error) => (error.code === "ENOENT" ? [] : Promise.reject(error))),
    readQuizState: async (day) => {
      try {
        return await readJson(`${pendingDir(day)}/answers.json`);
      } catch (error) {
        if (error.code === "ENOENT") return {};
        throw error;
      }
    },
    readReadme: () => readFile(path.join(repoRoot, "README.md"), "utf8"),
    gradeTheory: (input) => gradeTheory(client, input),
    checkBlank: (input) => checkBlank(client, input),
    explainWhy: (input) => explainWhy(client, input),
    readLesson: async (day) => {
      const entry = (await readJson(".daily/history.json")).find((e) => e.day === day);
      if (!entry) return "";
      return readFile(path.join(repoRoot, lessonPath(entry.track, day, entry.subtopic)), "utf8").catch(() => "");
    },
    runTests: async ({ day, className, source }) => {
      const testName = `${className}Test.java`;
      const stagedTest = `src/test/java/daily/day${pad3(day)}/${testName}`;
      await writeInRepo(repoRoot, source.path, source.content);
      await mkdir(path.dirname(path.join(repoRoot, stagedTest)), { recursive: true });
      await copyFile(path.join(repoRoot, pendingDir(day), testName), path.join(repoRoot, stagedTest));
      const outcome = await runTests(day, className, { cwd: repoRoot });
      if (!outcome.passed) {
        await rm(path.join(repoRoot, source.path), { force: true });
        await rm(path.join(repoRoot, stagedTest), { force: true });
      }
      return outcome;
    },
  };
}

async function applyResult(repoRoot, day, { status, writes, moves }) {
  for (const { path: file, content } of writes) await writeInRepo(repoRoot, file, content);
  for (const { from, to } of moves) {
    await mkdir(path.dirname(path.join(repoRoot, to)), { recursive: true });
    await rename(path.join(repoRoot, from), path.join(repoRoot, to));
  }
  if (status === "pass" || status === "skip") await rm(path.join(repoRoot, pendingDir(day)), { recursive: true, force: true });
}

export async function runGrade({ now, body, title, repoRoot, tempDir, client }) {
  const day = parseDayFromTitle(title);
  const deps = repoDeps(repoRoot, client);
  const pending = day === null ? null : await deps.readPending(day);
  const outcome = pending
    ? await grade({ day, body, today: tunisDate(now), deps })
    : { status: "invalid", reply: "This day is already closed or unknown.", writes: [], moves: [] };

  const commitMessages = {
    pass: () => `learn(day ${pad3(day)}): ${pending.track} – ${pending.title}`,
    skip: () => `chore(day ${pad3(day)}): skipped`,
    partial: () => `chore(day ${pad3(day)}): quiz progress`,
    missed: () => `chore(day ${pad3(day)}): quiz progress`,
  };
  if (commitMessages[outcome.status]) {
    await applyResult(repoRoot, day, outcome);
    const message = commitMessages[outcome.status]();
    await writeFile(path.join(tempDir, "commit-message.txt"), `${message}\n`);
  }
  await writeFile(path.join(tempDir, "reply.md"), `${outcome.reply}\n`);
  await writeFile(path.join(tempDir, "status.txt"), outcome.status);
  console.log(`Day ${day}: ${outcome.status}`);
  return outcome;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  await runGrade({
    now: new Date(),
    body: process.env.COMMENT_BODY ?? "",
    title: process.env.ISSUE_TITLE ?? "",
    repoRoot: process.cwd(),
    tempDir: process.env.RUNNER_TEMP ?? "/tmp",
    client: new Anthropic(),
  });
}
