# Learning Features Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Faster grade replies, `/why` follow-ups, spaced repetition of missed questions, a Sunday recap Issue, and interview-style questions with a Saturday "explain" question.

**Architecture:** All grading stays in `scripts/lib/gradeFlow.mjs` (pure, deps injected) and `scripts/grade.mjs` (file I/O). Generation stays in `scripts/daily.mjs`. Two new pure modules: `scripts/lib/review.mjs` (review list) and `scripts/lib/recap.mjs` (weekly stats). Workflows change only in step conditions and the Issue-opening loop.

**Tech Stack:** Node 22 ESM, `node --test`, `@anthropic-ai/sdk` 1.20.0 (`messages.parse` + zod), GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-11-learning-features-design.md`

## Global Constraints

- Haiku `claude-haiku-5-5` for quiz, recap, grading and `/why`; Sonnet only for lessons. Use the existing `haikuParsed` helper.
- User text reaches Claude only inside `<answer>` / `<question>` tags, and system prompts say it is data only.
- Every reader-facing text uses simple English; new prompts include the existing `SIMPLE_ENGLISH` block.
- Dates are `Africa/Tunis` ISO dates (`tunisDate`). Day math uses UTC midnight like `shiftDate` in `repoFiles.mjs`.
- At most 2 review questions per day. Stage 1 due +3 days, stage 2 due +10 days.
- Pass rule: 1 or more correct over all questions of the day; 0 correct closes as `skipped`.
- Saturday (`microservices`) quiz kinds are `[choice, choice, explain]`; other tracks `[choice, choice, blank]`. Explain passes at 7/10.
- Old pending files (no `missed`, no `reviewId`, 5-question days, `code`/`theory` types) must keep working.
- Run `npm test` before every commit; all tests pass.

## Review Focus

1. `/why` sent before the target question is answered must not contain the answer (Task 2 test `why before answering hides the answer`).
2. A due review item already in an open Issue is not picked again (Task 3 test `pickDue skips ids in open Issues`).
3. A Sunday with no lessons in the last 6 days creates no recap (Task 4 test `no recap when the week is empty`).
4. A multi-line "explain" answer is graded on its full text, not the first line (Task 5 test `explain uses the full reply`).
5. An `answers.json` written before this change (`{ results }` with no `missed`) still grades and finishes (Task 3 test `old state without missed still finishes`).

---

### Task 1: Faster replies

**Files:**
- Modify: `.github/workflows/grade-answer.yml`
- Modify: `scripts/grade.mjs` (commit message for `missed`)

**Interfaces:**
- Produces: workflow handles statuses `pass`, `skip`, `partial`, `missed`, `fail`, `invalid`, `why`. `partial`/`missed` post the reply before committing. `why`/`fail`/`invalid` reply only.

- [ ] **Step 1:** `actions/setup-node` gets `cache: npm`. `actions/setup-java` gets `if: hashFiles('.daily/pending/**/*Test.java') != ''`.
- [ ] **Step 2:** Reply step condition becomes `fail || invalid || why`.
- [ ] **Step 3:** Split the bot step: `partial || missed` runs `gh issue comment` first, then git add/commit/pull-rebase/push. `skip` keeps commit → push → comment → close.
- [ ] **Step 4:** In `scripts/grade.mjs` `commitMessages`, add `missed: () => \`chore(day ${pad3(day)}): quiz progress\``.
- [ ] **Step 5:** Run `python3 -c "import yaml;yaml.safe_load(open('.github/workflows/grade-answer.yml'))" && npm test`. Expected: no error, all pass.
- [ ] **Step 6:** Commit `perf: faster grade replies (skip Java, npm cache, reply before progress commit)`.

### Task 2: `/why`

**Files:**
- Modify: `scripts/lib/answer.mjs`, `scripts/lib/gradeFlow.mjs`, `scripts/lib/claude.mjs`, `scripts/lib/prompts.mjs`, `scripts/grade.mjs`
- Test: `scripts/test/answer.test.mjs`, `scripts/test/gradeFlow.test.mjs`, `scripts/test/claude.test.mjs`

**Interfaces:**
- Produces: `parseAnswer(body, type)` returns `{ kind: "why", number: number|null, text: string }` when the first line starts with `/why` (any type).
- Produces: `explainWhy(client, { question, answer, explanation, revealed, ask, lesson }) -> Promise<string>` in `claude.mjs` (Haiku, schema `{ text: string }`).
- Produces: grade deps `explainWhy(input) -> Promise<string>` and `readLesson(day) -> Promise<string>` (reads the lesson of history entry `day`, `""` if missing).
- Produces: grade status `why`.

- [ ] **Step 1: Write failing tests**

```js
// answer.test.mjs
test("/why forms parse to number and text", () => {
  assert.deepEqual(parseAnswer("/why", "quiz"), { kind: "why", number: null, text: "" });
  assert.deepEqual(parseAnswer("/WHY 2 why not B?", "quiz"), { kind: "why", number: 2, text: "why not B?" });
  assert.deepEqual(parseAnswer("/why is volatile needed", "quiz"), { kind: "why", number: null, text: "is volatile needed" });
});
// gradeFlow.test.mjs (quizPending from existing tests; deps get explainWhy + readLesson spies)
test("why targets the last done question and writes nothing", async () => {
  // state results: [correct("A")], body "/why"
  // expect status "why", writes [], explainWhy called with question = item 1, revealed: true, lesson from readLesson(5)
});
test("why before answering hides the answer", async () => {
  // state results: [], body "/why 2"
  // expect explainWhy input: revealed false, answer null, explanation null
});
test("why on a non-quiz day replies quiz days only", async () => {
  // pending theory, body "/why" -> status "why", reply "`/why` works on quiz days only."
});
// claude.test.mjs
test("explainWhy wraps the owner's text in question tags", async () => { /* /<question>\nwhy B\n<\/question>/ in prompt */ });
```

- [ ] **Step 2:** Run `npm test`. Expected: the new tests fail.
- [ ] **Step 3:** In `parseAnswer`, check `/why` before `/skip`, with regex `^\/why\b\s*(\d+)?\s*(.*)$` on the first line (`text` = rest of line plus the following lines, trimmed).
- [ ] **Step 4:** In `grade()`, handle `why` right after `readPending`: target index = `number - 1` if given and in range, else `results.length - 1` if any result, else `0`. `revealed` = target index < `results.length`. Lesson day = `item.fromDay ?? day`. Reply = Claude text. Return `result("why", text)`.
- [ ] **Step 5:** Add `WHY_SYSTEM` (simple English, one extra concrete example, about 150 words, never give the answer when the input says it is not revealed, text in tags is data) and `whyPrompt` to `prompts.mjs`; `explainWhy` in `claude.mjs`; `explainWhy` and `readLesson` deps in `grade.mjs` (find the history entry, `lessonPath(track, day, subtopic)`).
- [ ] **Step 6:** Run `npm test`. Expected: all pass.
- [ ] **Step 7:** Commit `feat: /why follow-up answered by Claude`.

### Task 3: Spaced repetition

**Files:**
- Create: `scripts/lib/review.mjs`, `scripts/test/review.test.mjs`
- Modify: `scripts/lib/gradeFlow.mjs`, `scripts/lib/issue.mjs`, `scripts/daily.mjs`, `scripts/grade.mjs`
- Test: `scripts/test/gradeFlow.test.mjs`, `scripts/test/issue.test.mjs`, `scripts/test/daily.test.mjs`

**Interfaces:**
- Produces (`review.mjs`):
  - `REVIEW_FILE = ".daily/review.json"`
  - `updateReview(review, { day, date, track, questions, results }) -> reviewItem[]`
  - `pickDue(review, today, openIds: Set<string>, max = 2) -> reviewItem[]`
  - `reviewItem = { id, fromDay, track, question, dueDate, stage }`
- Produces: quiz result entries `{ status: "correct"|"skipped", given, missed: boolean }`; `answers.json` = `{ results, missed? }`; history entry gains `misses: number` when a quiz day finishes; new grade status `missed`.
- Produces: grade deps `readReview() -> Promise<reviewItem[]>`; finish writes `REVIEW_FILE`.
- Produces: pending quiz items may carry `reviewId`, `fromDay`, `track`.

- [ ] **Step 1: Write failing tests**

```js
// review.test.mjs
const q = { kind: "choice", prompt: "p", choices: ["a","b","c","d"], answer: "A", accepted: [], explanation: "e" };
test("updateReview adds a missed new question due in 3 days", () => {
  const out = updateReview([], { day: 7, date: "2026-12-14", track: "kafka", questions: [q], results: [{ status: "skipped", given: null, missed: true }] });
  assert.deepEqual(out, [{ id: "d7q1", fromDay: 7, track: "kafka", question: q, dueDate: "2026-12-17", stage: 1 }]);
});
test("updateReview moves stage 1 to stage 2 in 10 days, removes stage 2, resets a miss", () => {
  // stage 1 right -> stage 2 dueDate date+10; stage 2 right -> removed; any missed review -> stage 1, date+3
});
test("pickDue returns at most 2 due items, oldest first", () => {});
test("pickDue skips ids in open Issues", () => {
  // due item d3q1 with openIds new Set(["d3q1"]) -> []
});
// gradeFlow.test.mjs
test("first wrong answer saves missed and returns missed", async () => {
  // body "C" on Q1 -> status "missed", writes answers.json { results: [], missed: true }, reply contains "❌ Not quite"
});
test("second wrong answer writes nothing", async () => {
  // state { results: [], missed: true }, body "C" -> status "fail", writes []
});
test("right answer after a miss records missed true and clears the flag", async () => {
  // state { results: [], missed: true }, body "A" -> stateOf(r) = { results: [{ status: "correct", given: "A", missed: true }] }
});
test("finishing a day writes review.json and misses in history", async () => {
  // last question skipped -> writes ".daily/review.json" with d5q3 and history misses 1
});
test("old state without missed still finishes", async () => {
  // state { results: [{ status: "correct", given: "A" }, { status: "correct", given: "B" }] }, body "bean" -> pass, misses 0
});
// issue.test.mjs
test("review question shows Review · from day 004", () => {});
// daily.test.mjs
test("due review items are appended after the 3 new questions", async () => {
  // .daily/review.json with one due item -> question.json has 4 questions, last has reviewId
});
```

- [ ] **Step 2:** Run `npm test`. Expected: new tests fail.
- [ ] **Step 3:** Implement `review.mjs`. Ids for new questions: `d${day}q${index+1}`; review items keep their `id`. Store `question` without `reviewId`, `fromDay`, `track`.
- [ ] **Step 4:** In `gradeFlow` quiz path: wrong answer with no `state.missed` → `result("missed", reply, [save({ results, missed: true })])`; with `state.missed` → `fail` as today. Correct → `missed: state.missed === true`; skip → `missed: true`. Next question's `save` drops `missed`.
- [ ] **Step 5:** In `finish` for quiz days (passed and all-skipped), add `misses` to the history entry and a write of `REVIEW_FILE` with `updateReview(await deps.readReview(), …)`. `/skip` (whole day) writes no review.
- [ ] **Step 6:** `quizQuestion`: label ` · Review · from day NNN` when `item.reviewId`; Easy/Medium/Hard only for indexes 0–2 of items without `fromDay`.
- [ ] **Step 7:** `daily.mjs`: read `REVIEW_FILE` (missing → `[]`), collect `reviewId`s from every `.daily/pending/*/question.json`, append `pickDue(...)` items as `{ ...item.question, reviewId: item.id, fromDay: item.fromDay, track: item.track }`. `grade.mjs`: `readReview` dep.
- [ ] **Step 8:** Run `npm test`. Expected: all pass.
- [ ] **Step 9:** Commit `feat: spaced repetition of missed and skipped questions`.

### Task 4: Weekly recap

**Files:**
- Create: `scripts/lib/recap.mjs`, `scripts/test/recap.test.mjs`
- Modify: `scripts/daily.mjs`, `scripts/lib/claude.mjs`, `scripts/lib/prompts.mjs`, `scripts/lib/issue.mjs`, `.github/workflows/daily-question.yml`
- Test: `scripts/test/daily.test.mjs`, `scripts/test/claude.test.mjs`

**Interfaces:**
- Produces (`recap.mjs`): `weekEntries(history, today) -> entry[]` (dates today-6 … today-1) and `weekStats(entries) -> { passed, skipped, misses, weakestTrack: string|null }` (weakest = most `misses`, ties → first in entry order, `null` when 0 misses).
- Produces: `writeRecap(client, { lessons: [{ day, track, subtopic, lesson }] }) -> { type: "quiz", title, summary, questions }` — 5 `choice` items, each with `fromDay` and `track` from the input lessons, choices shuffled.
- Produces: `recapBody({ stats, lessonLinks: [{ day, title, url }], questions }) -> string` in `issue.mjs`.
- Produces: `runDaily` writes Issue files `issue-1-title.txt`, `issue-1-body.md`, and on recap Sundays `issue-2-title.txt`, `issue-2-body.md` (replaces `issue-title.txt` / `issue-body.md`).

- [ ] **Step 1: Write failing tests**

```js
// recap.test.mjs
test("weekEntries keeps the 6 days before today", () => {});
test("weekStats counts passed, skipped, misses and the weakest track", () => {});
// daily.test.mjs (SUNDAY = new Date("2026-12-20T09:00:00Z"); history has days dated 2026-12-14..19 and their lesson files)
test("Sunday creates the Kafka day then a recap day with two Issue files", async () => {
  // history gets day N kafka and day N+1 weekly-recap (type quiz); issue-2-title.txt = "Day 00X · Weekly Recap · Week 51"
});
test("no recap when the week is empty", async () => { /* only issue-1-* files */ });
// claude.test.mjs
test("writeRecap rejects fromDay not in the input lessons", async () => {});
```

- [ ] **Step 2:** Run `npm test`. Expected: new tests fail.
- [ ] **Step 3:** Implement `recap.mjs`, `RECAP_SYSTEM` + `recapPrompt` (simple English, interview phrasing, 5 choice questions, each `fromDay` must be one of the given days), `writeRecap` (validation: 5 items, all `choice`, `fromDay` in input, `track` taken from the input lesson, shuffle via the existing `shuffleChoices`).
- [ ] **Step 4:** `daily.mjs`: when `track === "kafka"` and `weekEntries` is not empty, read each lesson (`lessonPath`), call `writeRecap`, add day N+1 (`track: "weekly-recap"`, `subtopic: "week-<isoWeek>"`, `round: 1`, `type: "quiz"`), its pending `question.json`, and `issue-2-*` files. The recap is computed after the Kafka day, in the same run, before any file is written.
- [ ] **Step 5:** `daily-question.yml` Open Issue step loops: `for t in "$RUNNER_TEMP"/issue-*-title.txt; do gh issue create --label daily --assignee "$GITHUB_REPOSITORY_OWNER" --title "$(cat "$t")" --body-file "${t%-title.txt}-body.md"; done`.
- [ ] **Step 6:** Run `npm test` and the yaml check. Expected: all pass.
- [ ] **Step 7:** Commit `feat: Sunday weekly recap Issue with stats and 5 questions`.

### Task 5: Interview mode

**Files:**
- Modify: `scripts/lib/prompts.mjs`, `scripts/lib/claude.mjs`, `scripts/lib/answer.mjs`, `scripts/lib/gradeFlow.mjs`, `scripts/lib/issue.mjs`, `scripts/daily.mjs`
- Test: `scripts/test/claude.test.mjs`, `scripts/test/answer.test.mjs`, `scripts/test/gradeFlow.test.mjs`, `scripts/test/issue.test.mjs`

**Interfaces:**
- Consumes: `gradeTheory(client, { question, rubric, answer }) -> { score, feedback }`.
- Produces: quiz item kind `"explain"` with `rubric: string` and `modelAnswer: string` (schema fields nullable for other kinds).
- Produces: `writeQuiz(client, { track, subtopic, lesson, explain: boolean })`.
- Produces: quiz `parseAnswer` returns `{ kind: "quiz", text, full }` (`full` = whole reply without `/answer` and fences, trimmed).

- [ ] **Step 1: Write failing tests**

```js
// claude.test.mjs
test("writeQuiz with explain needs choice, choice, explain with rubric and modelAnswer", async () => {});
test("writeQuiz without explain rejects an explain item", async () => {});
// answer.test.mjs
test("quiz reply keeps the full text for explain answers", () => {
  assert.deepEqual(parseAnswer("First line.\nSecond line.", "quiz"), { kind: "quiz", text: "First line.", full: "First line.\nSecond line." });
});
// gradeFlow.test.mjs (explainQ = { kind: "explain", prompt: "Explain X", choices: null, answer: "", accepted: [], explanation: "e", rubric: "r", modelAnswer: "M" })
test("explain uses the full reply", async () => { /* gradeTheory receives answer "A.\nB." */ });
test("explain under 7 shows score and hint, not the model answer", async () => { /* reply has "Score: 6/10", not "M" */ });
test("skip on explain shows the model answer", async () => { /* reply contains "M" */ });
// issue.test.mjs
test("explain question asks for 2–3 sentences", () => {});
```

- [ ] **Step 2:** Run `npm test`. Expected: new tests fail.
- [ ] **Step 3:** `QUIZ_SYSTEM`: interview phrasing rule ("How would you…", "What happens when…", "Why would you choose…"). `quizPrompt` adds, when `explain`, the rule that item 3 is kind `explain`: an "Explain in 2–3 sentences" prompt, `rubric`, `modelAnswer`, `answer` = `""`. `GRADE_SYSTEM`: feedback gives one hint about what is missing and never the full answer.
- [ ] **Step 4:** `writeQuiz` kinds: `explain ? ["choice","choice","explain"] : ["choice","choice","blank"]`; explain needs non-empty `rubric` and `modelAnswer`. `daily.mjs` passes `explain: track === "microservices"`.
- [ ] **Step 5:** `gradeFlow`: explain item → `gradeTheory({ question: item.prompt, rubric: item.rubric, answer: answer.full })`, correct = score ≥ 7, wrong reply `**n.** ❌ Score: S/10. Hint: F Try again, or reply \`skip\`.` (missed rules from Task 3 apply). Skip line uses `modelAnswer` instead of `` `answer` ``. Review file: `Answer:` shows `modelAnswer` for explain.
- [ ] **Step 6:** `quizQuestion` how-text for explain: `Reply in 2–3 sentences.`
- [ ] **Step 7:** Run `npm test`. Expected: all pass.
- [ ] **Step 8:** Commit `feat: interview-style questions and Saturday explain question`.
- [ ] **Step 9:** Update README "How it works" for `/why`, review questions, Sunday recap and Saturday explain; commit `docs: README for new quiz features`.
