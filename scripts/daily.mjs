import Anthropic from "@anthropic-ai/sdk";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { parse } from "yaml";
import { asciiDiagrams, fixDiagrams, writeLesson, writeQuiz } from "./lib/claude.mjs";
import { issueBody, issueTitle } from "./lib/issue.mjs";
import { checkWithMmdc, embedDiagrams, ensureDiagrams, renderWithMmdc } from "./lib/mermaid.mjs";
import { lessonPath, pad3, pendingDir } from "./lib/repoFiles.mjs";
import { REVIEW_FILE, pickDue } from "./lib/review.mjs";
import { nextDayNumber, nextSubtopic, trackFor, tunisDate } from "./lib/schedule.mjs";

const NEWS_FEED = "https://spring.io/blog.atom";
const NEWS_TIMEOUT_MS = 10_000;
const SATURDAY = 6;

function isoWeek(isoDate) {
  const date = new Date(`${isoDate}T00:00:00Z`);
  const thursday = new Date(date.getTime() + (4 - (date.getUTCDay() || 7)) * 86_400_000);
  const firstDay = Date.UTC(thursday.getUTCFullYear(), 0, 1);
  return Math.ceil(((thursday - firstDay) / 86_400_000 + 1) / 7);
}

const isNewsDay = (isoDate) =>
  new Date(`${isoDate}T00:00:00Z`).getUTCDay() === SATURDAY && isoWeek(isoDate) % 2 === 0;

export async function fetchSpringNews() {
  try {
    const response = await fetch(NEWS_FEED, { signal: AbortSignal.timeout(NEWS_TIMEOUT_MS) });
    if (!response.ok) return [];
    const atom = await response.text();
    const entries = [...atom.matchAll(/<entry>[\s\S]*?<title[^>]*>([\s\S]*?)<\/title>/g)];
    return entries.slice(0, 5).map((match) => match[1].replace(/<!\[CDATA\[|\]\]>/g, "").trim());
  } catch {
    return [];
  }
}

async function readReview(repoRoot) {
  try {
    return JSON.parse(await readFile(path.join(repoRoot, REVIEW_FILE), "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
}

async function openReviewIds(repoRoot) {
  const dir = path.join(repoRoot, ".daily/pending");
  const days = await readdir(dir).catch(() => []);
  const ids = new Set();
  for (const name of days) {
    const pending = JSON.parse(await readFile(path.join(dir, name, "question.json"), "utf8").catch(() => "{}"));
    for (const item of pending.questions ?? []) if (item.reviewId) ids.add(item.reviewId);
  }
  return ids;
}

export async function runDaily({ now, client, check, render, fetchNews, repoRoot, tempDir, repository }) {
  const today = tunisDate(now);
  const track = trackFor(today);
  const historyFile = path.join(repoRoot, ".daily/history.json");
  const history = JSON.parse(await readFile(historyFile, "utf8"));
  const topics = parse(await readFile(path.join(repoRoot, "topics.yml"), "utf8"));
  const { subtopic, round } = nextSubtopic(topics, history, track);
  const day = nextDayNumber(history);

  const news = isNewsDay(today) ? await fetchNews() : [];
  const draft = await writeLesson(client, { track, subtopic, round, news });
  const lesson = await ensureDiagrams(draft, {
    check,
    askFix: (md, errors) => fixDiagrams(client, md, errors),
    askAscii: (md) => asciiDiagrams(client, md),
  });
  const question = await writeQuiz(client, { track, subtopic, lesson });
  const due = pickDue(await readReview(repoRoot), today, await openReviewIds(repoRoot));
  question.questions.push(...due.map((item) => ({ ...item.question, reviewId: item.id, fromDay: item.fromDay, track: item.track })));

  const files = new Map();
  const lessonFile = lessonPath(track, day, subtopic);
  const imagePrefix = path.join(repoRoot, path.dirname(lessonFile), "img", path.basename(lessonFile, ".md"));
  await mkdir(path.dirname(imagePrefix), { recursive: true });
  const embedded = await embedDiagrams(lesson, { render, imagePrefix });
  files.set(lessonFile, embedded.md);
  const pending = pendingDir(day);
  files.set(`${pending}/question.json`, JSON.stringify({ ...question, day, date: today, track, subtopic, round }, null, 2) + "\n");
  const entry = { day, date: today, track, subtopic, round, type: question.type, status: "open", passedOn: null };
  files.set(".daily/history.json", JSON.stringify([...history, entry], null, 2) + "\n");

  const lessonUrl = `https://github.com/${repository}/blob/main/${lessonFile}`;
  const outside = new Map([
    [path.join(tempDir, "issue-title.txt"), issueTitle(day, track, question.title)],
    [path.join(tempDir, "issue-body.md"), issueBody({ lessonUrl, ...question })],
  ]);

  const written = [...embedded.images];
  for (const [file, content] of [...[...files].map(([f, c]) => [path.join(repoRoot, f), c]), ...outside]) {
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, content);
    written.push(file);
  }
  console.log(`Day ${pad3(day)} ${track}: ${subtopic}`);
  return written;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  await runDaily({
    now: new Date(),
    client: new Anthropic(),
    check: checkWithMmdc,
    render: renderWithMmdc,
    fetchNews: fetchSpringNews,
    repoRoot: process.cwd(),
    tempDir: process.env.RUNNER_TEMP ?? "/tmp",
    repository: process.env.GITHUB_REPOSITORY ?? "owner/repo",
  });
}
