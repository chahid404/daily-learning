# Daily Learning Repo Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A public GitHub repo that posts a daily lesson + question as an Issue, grades the owner's Issue-comment answer, and commits passed answers under the owner's name.

**Architecture:** Two GitHub Actions workflows call small Node 22 scripts. `daily-question.yml` (cron) asks Claude for a lesson and a question, commits them as the bot, and opens an Issue. `grade-answer.yml` (issue_comment) runs JUnit for code answers or asks Claude for a rubric score, then commits the answer as the owner and closes the Issue. All logic lives in pure functions under `scripts/lib/`, tested with `node:test`; entry scripts only wire I/O.

**Tech Stack:** Node 22 (ESM), `@anthropic-ai/sdk`, `zod`, `yaml`, `node:test`; Java 21 + Maven + JUnit 5 for code answers; `@mermaid-js/mermaid-cli` (`mmdc`) in Actions; `gh` CLI in Actions.

**Spec:** `docs/superpowers/specs/2026-12-11-daily-learning-design.md`

## Global Constraints

- Public repo, runs only on GitHub Actions. No server, no bot outside GitHub.
- Cron `0 7 * * *` = 08:00 `Africa/Tunis` (no DST). All "today" dates use `Africa/Tunis`.
- Models: lessons `claude-sonnet-5-5`; questions and grading `claude-haiku-5-5`. Sonnet calls send `betas: ["server-side-fallback-2026-07-01"]` and `fallbacks: "default"`. Every call checks `stop_reason === "refusal"` before reading content.
- Prices (cached 2026-11-03): Sonnet 5.5 $2 / $10 per MTok, Haiku 5.5 $0.10 / $0.50. Expected cost ≈ $1.5/month. Cap stays $5/month.
- Secret `ANTHROPIC_API_KEY`; repo variables `OWNER_NAME`, `OWNER_EMAIL` (GitHub noreply email).
- Grading runs only when `comment.user.login == github.repository_owner`, the Issue has label `daily`, and the Issue is open.
- Bot commits use `github-actions[bot]` / `41898283+github-actions[bot]@users.noreply.github.com`. Only passed answers use the owner identity.
- Lesson read time 5–10 min; code answers are one method of about 10 lines; theory answers 5–8 sentences; theory pass = score ≥ 7/10.
- Tracks by weekday: Mon `spring-boot`, Tue `data-structures`, Wed `algorithms`, Thu `system-design`, Fri `design-patterns`, Sat `microservices`, Sun `kafka`.
- Lesson sections, in this order: Why it matters · Core idea · How it works · Java / Spring example · Common mistakes · Cheat sheet.

## Review Focus

1. **Comment by anyone other than the owner, or on a closed/non-daily Issue** → nothing runs, nothing is committed. (Task 7)
2. **Two comments seconds apart, or grading while the daily job pushes** → jobs run one at a time; no lost commit, no push rejection. (Task 7, shared `concurrency` group in Tasks 5 and 7)
3. **Code question answered without a ```` ```java ```` block, or with text only** → reply "No java code block found", no grading, no commit. (Task 6)
4. **Code that does not compile or never ends** → fail reply with the first 40 lines of compiler/test output; Maven step times out after 3 min. (Task 6)
5. **Claude refusal, bad JSON, or Mermaid still broken after the fix attempt** → no half-made Issue; the workflow fails and GitHub emails the owner. Answering an old Issue still works but does not extend the streak. (Tasks 3, 4, 2)

---

### Task 1: Repo scaffold and topic schedule

**Files:**
- Create: `package.json`, `pom.xml`, `.gitignore`, `topics.yml`, `.daily/history.json` (`[]`)
- Create: `scripts/lib/schedule.mjs`
- Test: `scripts/test/schedule.test.mjs`

**Interfaces:**
- Produces:
  - `TRACKS: Record<number, string>` (0 = Sunday … 6 = Saturday, values from Global Constraints)
  - `tunisDate(now: Date): string` → `"YYYY-MM-DD"` in `Africa/Tunis`
  - `trackFor(isoDate: string): string`
  - `nextSubtopic(topics: Record<string,string[]>, history: HistoryEntry[], track: string): { subtopic: string, round: number }` — first subtopic of the track not yet `passed` or `skipped` in the current round; when all are used, round + 1 and start again.
  - `nextDayNumber(history: HistoryEntry[]): number` → max `day` + 1, or 1.
  - `HistoryEntry = { day: number, date: string, track: string, subtopic: string, round: number, type: "code"|"theory", status: "open"|"passed"|"skipped", passedOn: string|null }`

- [ ] **Step 1: Init repo and project files**
  - `git init`, Node `package.json` with `"type": "module"`, deps `@anthropic-ai/sdk`, `zod`, `yaml`; script `"test": "node --test scripts/test/"`.
  - `pom.xml`: groupId `daily`, Java 21, JUnit Jupiter 5.11, surefire 3.x. No main code yet.
  - `topics.yml`: one key per track id with the subtopic lists from the design chat (5 groups per track, flattened, about 20 entries each, basics first).
- [ ] **Step 2: Write failing tests**
  - `trackFor("2026-12-14")` → `"spring-boot"` (Monday); `trackFor("2026-12-13")` → `"kafka"`.
  - `tunisDate(new Date("2026-12-14T23:30:00Z"))` → `"2026-12-15"`.
  - `nextSubtopic({kafka:["a","b"]}, [], "kafka")` → `{subtopic:"a", round:1}`.
  - With history passed `a` and skipped `b` in round 1 → `{subtopic:"a", round:2}`.
  - An `open` entry does not count as used.
  - `nextDayNumber([])` → 1; `nextDayNumber([{day:41},{day:7}])` → 42.
- [ ] **Step 3: Run** `npm test` → FAIL (module missing).
- [ ] **Step 4: Implement `scripts/lib/schedule.mjs`.** Use `Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Tunis" })` for the date.
- [ ] **Step 5: Run** `npm test` → PASS. `mvn -q validate` → exit 0.
- [ ] **Step 6: Commit** `feat: scaffold repo and weekday topic schedule`

---

### Task 2: Repo paths, history and streak

**Files:**
- Create: `scripts/lib/repoFiles.mjs`
- Test: `scripts/test/repoFiles.test.mjs`

**Interfaces:**
- Consumes: `HistoryEntry` (Task 1)
- Produces:
  - `pad3(n: number): string` → `"042"`
  - `lessonPath(track, day, subtopic): string` → `lessons/<track>/day-NNN-<slug>.md` (slug: lowercase, non-alphanumerics → `-`, max 50 chars)
  - `pendingDir(day): string` → `.daily/pending/day-NNN`
  - `answerPath(date, day, track): string` → `answers/YYYY/MM/day-NNN-<track>.md`
  - `javaPackage(day): string` → `daily.dayNNN`
  - `computeStreak(history: HistoryEntry[], today: string): number` — count back from `today` (or from yesterday if today has no pass yet) over consecutive calendar dates whose entry has `status:"passed"` and `passedOn === date`.
  - `renderStats(history, today): string` — Markdown block placed between `<!-- stats:start -->` and `<!-- stats:end -->` in README: streak, days passed, per-track counts.
  - `replaceStats(readme: string, stats: string): string`

- [ ] **Step 1: Write failing tests**
  - `lessonPath("kafka", 42, "Delivery semantics & idempotent producer")` → `"lessons/kafka/day-042-delivery-semantics-idempotent-producer.md"`.
  - `answerPath("2026-12-14", 3, "spring-boot")` → `"answers/2026/12/day-003-spring-boot.md"`.
  - Streak: passes on 12-12, 12-13, 12-14 (same day), today 12-14 → 3. Today 12-15 with no pass yet → 3. A gap on 12-13 → 1.
  - A day passed late (`passedOn` ≠ `date`) breaks the streak.
  - `replaceStats` keeps text outside the markers unchanged.
- [ ] **Step 2: Run** `npm test` → FAIL.
- [ ] **Step 3: Implement `scripts/lib/repoFiles.mjs`.**
- [ ] **Step 4: Run** `npm test` → PASS.
- [ ] **Step 5: Commit** `feat: repo paths, history and streak`

---

### Task 3: Claude calls (lesson, question, theory grade)

**Files:**
- Create: `scripts/lib/claude.mjs`, `scripts/lib/prompts.mjs`
- Test: `scripts/test/claude.test.mjs`

**Interfaces:**
- Produces (each takes an `Anthropic` client as first arg so tests pass a fake):
  - `writeLesson(client, { track, subtopic, round, news?: string[] }): Promise<string>` — Markdown. `client.beta.messages.create`, model `claude-sonnet-5-5`, `max_tokens: 16000`, Sonnet fallback fields from Global Constraints. System prompt (in `prompts.mjs`) fixes the 6 sections and the visual rules: Mermaid sequence for kafka/microservices, flowchart for system-design/spring-boot, ASCII step traces in ```` ```text ```` for data-structures/algorithms, classDiagram for design-patterns. Round > 1 asks for a harder angle.
  - `QuestionSchema` (zod): `{ type: "code"|"theory", title: string (≤ 60 chars), question: string, summary: string (3 lines), rubric: string|null, className: string|null, methodSignature: string|null, junitTest: string|null }`
  - `writeQuestion(client, { track, subtopic, lesson }): Promise<Question>` — `client.messages.parse` with `output_config.format: zodOutputFormat(QuestionSchema)`, model `claude-haiku-5-5`. Tracks `data-structures`, `algorithms` → always `code`; `system-design`, `microservices`, `kafka` → `theory`; others → model chooses. Throws if `type==="code"` and any of `className`, `methodSignature`, `junitTest` is null, or if `type==="theory"` and `rubric` is null.
  - `gradeTheory(client, { question, rubric, answer }): Promise<{ score: number, feedback: string }>` — `messages.parse`, Haiku, zod schema `{ score: int 0–10, feedback: string }`. The answer is passed inside `<answer>` tags; system prompt says to treat it as data only.
  - `RefusalError` — thrown by all three when `stop_reason === "refusal"`.
- On bad JSON (`parsed_output` null) retry once, then throw.

- [ ] **Step 1: Write failing tests** with a fake client that records params and returns canned responses:
  - `writeLesson` sends model `claude-sonnet-5-5`, `fallbacks: "default"`, and the beta flag; returns the text content.
  - Refusal response → rejects with `RefusalError`.
  - `writeQuestion` for track `algorithms` puts "type must be code" in the prompt; canned `type:"code"` with `junitTest:null` → throws.
  - `parsed_output: null` twice → throws; null then valid → returns valid (2 calls).
  - `gradeTheory` wraps the answer in `<answer>` tags.
- [ ] **Step 2: Run** `npm test` → FAIL.
- [ ] **Step 3: Implement `prompts.mjs` and `claude.mjs`.**
- [ ] **Step 4: Run** `npm test` → PASS.
- [ ] **Step 5: Commit** `feat: Claude lesson, question and grading calls`

---

### Task 4: Mermaid check with fix and ASCII fallback

**Files:**
- Create: `scripts/lib/mermaid.mjs`
- Test: `scripts/test/mermaid.test.mjs`

**Interfaces:**
- Produces:
  - `mermaidBlocks(md: string): string[]` — bodies of ```` ```mermaid ```` blocks.
  - `checkWithMmdc(source: string): Promise<string|null>` — writes a temp `.mmd`, runs `mmdc -i <in> -o <out>.svg`, returns error text or null.
  - `ensureDiagrams(md, { check, askFix, askAscii }): Promise<string>` — if all blocks pass, return `md`. Else `askFix(md, errors)` once and re-check. If still failing, `askAscii(md)` (lesson rewritten with every Mermaid block turned into an ASCII ```` ```text ```` block), then confirm no Mermaid blocks remain or throw.
  - `askFix` / `askAscii` are implemented in `claude.mjs` as `fixDiagrams(client, md, errors)` and `asciiDiagrams(client, md)` (Sonnet, same request settings as `writeLesson`).

- [ ] **Step 1: Write failing tests** with fake `check`/`askFix`/`askAscii`:
  - 2 blocks found in a sample with one `mermaid` and one `java` block → 1 block.
  - All pass → `askFix` never called.
  - Fail then pass after fix → `askFix` called once, `askAscii` never.
  - Fail, fail → `askAscii` called once; result contains no ```` ```mermaid ````.
  - `askAscii` result still has Mermaid → throws.
- [ ] **Step 2: Run** `npm test` → FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test` → PASS. Manual: `npx -y @mermaid-js/mermaid-cli mmdc --version` works locally.
- [ ] **Step 5: Commit** `feat: Mermaid check with fix and ASCII fallback`

---

### Task 5: Daily question job

**Files:**
- Create: `scripts/lib/issue.mjs`, `scripts/daily.mjs`, `.github/workflows/daily-question.yml`, `README.md` (intro + stats markers)
- Test: `scripts/test/issue.test.mjs`

**Interfaces:**
- Consumes: Tasks 1–4.
- Produces:
  - `issueTitle(day, track, title): string` → `Day 042 · Kafka · <title>` (track shown in Title Case).
  - `parseDayFromTitle(title): number|null`
  - `issueBody({ lessonUrl, summary, question, type, methodSignature }): string` — order: lesson link → summary → question → "How to answer" (code: reply with one ```` ```java ```` block containing the full method `methodSignature`; theory: reply in 5–8 sentences; any type: `/skip` if the question is broken).
  - `daily.mjs` (no exports) writes: lesson file, `.daily/pending/day-NNN/question.json`, for code also `.daily/pending/day-NNN/<ClassName>Test.java` (its `package` line replaced with `package daily.dayNNN;` whatever Claude wrote); appends an `open` HistoryEntry; writes `$RUNNER_TEMP/issue-title.txt` and `$RUNNER_TEMP/issue-body.md`. Saturday on even ISO weeks: fetch `https://spring.io/blog.atom`, pass the 5 newest titles as `news` (fetch failure → no news, continue).
- Workflow: triggers `schedule: cron "0 7 * * *"` and `workflow_dispatch`; `permissions: contents: write, issues: write`; `concurrency: { group: repo-write, cancel-in-progress: false }`; steps: checkout → setup-node 22 + `npm ci` → `npm i -g @mermaid-js/mermaid-cli` → `node scripts/daily.mjs` → bot git identity, `git add -A`, commit `chore: day NNN lesson and question`, push → `gh label create daily --force` → `gh issue create --label daily --title "$(cat …)" --body-file …`. If `daily.mjs` fails, no commit and no Issue.

- [ ] **Step 1: Write failing tests**
  - `issueTitle(42, "system-design", "Rate limiter")` → `"Day 042 · System Design · Rate limiter"`.
  - `parseDayFromTitle("Day 042 · Kafka · x")` → 42; `"hello"` → null.
  - Body for a code question contains the method signature and the `/skip` line; the lesson link comes before the question.
- [ ] **Step 2: Run** `npm test` → FAIL.
- [ ] **Step 3: Implement `issue.mjs`, `daily.mjs`, the workflow and README.**
- [ ] **Step 4: Run** `npm test` → PASS. Local dry run: `ANTHROPIC_API_KEY=… RUNNER_TEMP=/tmp/dl node scripts/daily.mjs` → lesson file and `question.json` exist; open the lesson and check the 6 sections and one diagram.
- [ ] **Step 5: Commit** `feat: daily lesson and question job`

---

### Task 6: Answer parsing and Java runner

**Files:**
- Create: `scripts/lib/answer.mjs`, `scripts/lib/javaRunner.mjs`
- Test: `scripts/test/answer.test.mjs`, `scripts/test/javaRunner.test.mjs`

**Interfaces:**
- Produces:
  - `parseAnswer(body: string, type): { kind:"skip" } | { kind:"code", code: string } | { kind:"theory", text: string } | { kind:"invalid", reason: string }` — `/skip` on the first line → skip. Code: first ```` ```java ```` (or ```` ```Java ````) block, else invalid "No java code block found". Theory: trimmed body, invalid if under 40 characters.
  - `sourceFile({ day, className, code }): { path: string, content: string }` → `src/main/java/daily/dayNNN/<ClassName>.java` = `package daily.dayNNN;` + common imports (`java.util.*`, `java.util.stream.*`) + `public class <ClassName> { <code> }`.
  - `runTests(day, className, exec = execFile): Promise<{ passed: boolean, output: string }>` — `mvn -q -B test -Dtest=daily.dayNNN.*` with a 180 s timeout; `output` is the first 40 lines of stdout+stderr.

- [ ] **Step 1: Write failing tests**
  - `/skip\nbroken test` → skip. Code body with prose + java block → code with only the block content. No block → invalid with the exact reason. Theory "ok" → invalid.
  - `sourceFile({day:7, className:"LruCache", code:"int get(int k){return 0;}"})` path `src/main/java/daily/day007/LruCache.java`, content starts with `package daily.day007;`.
  - `runTests` with a fake `exec` that rejects with `{ killed: true }` → `{ passed:false }` and output mentions "timed out after 180 s".
- [ ] **Step 2: Run** `npm test` → FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test` → PASS. Manual: put a sample class + test under `daily/day999`, run `runTests(999, …)` → passed true; break the method → passed false with the assertion line in output. Delete the sample.
- [ ] **Step 5: Commit** `feat: answer parsing and Maven test runner`

---

### Task 7: Grade job

**Files:**
- Create: `scripts/grade.mjs`, `.github/workflows/grade-answer.yml`
- Create: `scripts/lib/gradeFlow.mjs`
- Test: `scripts/test/gradeFlow.test.mjs`

**Interfaces:**
- Consumes: Tasks 2, 3, 5, 6.
- Produces:
  - `grade({ day, body, today, deps }): Promise<{ status: "pass"|"fail"|"skip"|"invalid", reply: string, writes: {path,content}[], moves: {from,to}[] }>` — pure flow; `deps` = `{ readPending, runTests, gradeTheory, readHistory }`.
    - skip → history entry `skipped`, reply "Skipped. No commit.", status `skip`.
    - invalid → reply = reason.
    - code → write source file, `runTests`; fail → reply with output in a ```` ```text ```` block, and remove the source file write; pass → move `<ClassName>Test.java` from pending to `src/test/java/daily/dayNNN/`, write answer Markdown (question + link to source file).
    - theory → `gradeTheory`; score < 7 → fail reply with score + feedback; ≥ 7 → answer Markdown with question, answer, score, feedback.
    - pass → history entry `passed` with `passedOn = today`, README stats updated, reply "Passed ✅ (streak N)".
  - `grade.mjs` reads `COMMENT_BODY`, `ISSUE_TITLE` from env (never interpolated into shell), applies `writes`/`moves`, writes `$RUNNER_TEMP/reply.md` and `$RUNNER_TEMP/status.txt`.
- Workflow: `on: issue_comment: types: [created]`; job `if: contains(github.event.issue.labels.*.name, 'daily') && github.event.issue.state == 'open' && !github.event.issue.pull_request && github.event.comment.user.login == github.repository_owner`; same `concurrency: repo-write`; steps: checkout → setup-node 22 + `npm ci` → setup-java 21 temurin with Maven cache → `node scripts/grade.mjs` (env from `github.event`) → `gh issue comment --body-file reply.md` → if pass: git identity from `vars.OWNER_NAME`/`vars.OWNER_EMAIL`, commit `learn(day NNN): <track> – <title>`, `git pull --rebase` then push → `gh issue close`; if skip: bot identity, commit history, push, close.

- [ ] **Step 1: Write failing tests** (fake deps):
  - Theory score 6 → `fail`, no writes to `answers/`. Score 7 → `pass`, writes answer file, history `passed`, README stats.
  - Code with failing tests → `fail`, reply contains the test output, no source file in `writes`.
  - Code passing → `pass`, test move from pending, source file written.
  - `/skip` → `skip`, history `skipped`, no answer file.
  - Missing java block → `invalid`, no writes.
  - Old Issue (entry date 12-10, today 12-12) passes → `passedOn: "2026-12-12"`, streak not extended.
- [ ] **Step 2: Run** `npm test` → FAIL.
- [ ] **Step 3: Implement `gradeFlow.mjs`, `grade.mjs` and the workflow.**
- [ ] **Step 4: Run** `npm test` → PASS.
- [ ] **Step 5: Commit** `feat: grade answers from Issue comments`

---

### Task 8: Go live and day-one checks (manual, with the owner)

**Files:** none new. README gets setup notes.

- [ ] **Step 1:** Owner creates a public GitHub repo, pushes `main`.
- [ ] **Step 2:** Owner adds secret `ANTHROPIC_API_KEY` and variables `OWNER_NAME`, `OWNER_EMAIL` (noreply email from GitHub email settings). Owner sets "Watch → All activity" and turns on GitHub mobile push notifications.
- [ ] **Step 3:** Run `daily-question` with workflow_dispatch → Issue appears; phone gets a push.
- [ ] **Step 4:** On the phone: open the lesson link in the app, then in the browser. Record whether Mermaid renders in each.
- [ ] **Step 5:** Answer once wrong, once right from the phone. Expect a fail reply, then "Passed ✅", Issue closed, and the commit on the owner's contribution graph (can take up to 24 h to show).
- [ ] **Step 6:** Comment from a second account → nothing runs.
- [ ] **Step 7:** Commit setup notes: `docs: setup notes`
