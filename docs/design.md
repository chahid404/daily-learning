# Daily Learning Repo — Design

Date: 2026-12-11 · Status: approved in chat

## Intent

One question a day on Java and backend topics, answered from a phone.
A passed answer becomes a commit on GitHub. Three goals:

1. Learn and stay up to date.
2. Build a daily habit with low friction.
3. Grow the GitHub profile with **real work** (own answers and code), not bot noise.

## Goals

- Daily push notification on the phone with today's lesson and question.
- A short lesson before every question: a Markdown file with visuals, read in 5–10 minutes.
- Answer fully from the GitHub mobile app (comment on an Issue).
- Objective "pass": JUnit tests for code, rubric grading for theory.
- On pass: the answer is committed under the owner's identity, so it counts on the contribution graph.

## Non-goals

- No web UI, no Telegram/Slack bot, no own server.
- No laptop step in the daily loop.
- No leaderboard, no multi-user support.

## Anti-goals (failure even if it works)

- Commits that do not contain the owner's own answer.
- Questions too long to answer on a phone in 15–20 minutes.
- Monthly AI cost above about $5.

## Constraints

- Runs only on GitHub Actions in a **public** repo (free minutes).
- Java 21, Maven, JUnit 5 for code questions.
- Claude API key stored as repo secret `ANTHROPIC_API_KEY`. Models: `claude-sonnet-5-5` for lessons
  (quality matters), `claude-haiku-5-5` for questions and grading. Prices: Sonnet 5.5 $2 / $10 per MTok,
  Haiku 5.5 $0.10 / $0.50. Expected cost about $1.5/month, inside the $5 cap.
- Only comments by the repo owner trigger grading. Their code runs in the Actions runner, so no one else's may.

## Approaches considered

| Approach | Trade-off | Decision |
|---|---|---|
| GitHub Issue + answer in a branch/PR | Real code, but awkward on a phone | Dropped |
| Telegram bot + Claude commits | Easy on phone, but commits are bot text and need hosting | Dropped |
| Local CLI + desktop notification | Fastest to build, but no phone | Dropped |
| **GitHub Issue + answer as Issue comment** | Phone friendly, own work, no hosting. Code typed on a phone keyboard must stay small | **Chosen** |

The owner answers on a phone most days, so this was the deciding factor.

## Design

### Repo layout

```
daily-learning/
  topics.yml                      # tracks per weekday + subtopic lists
  .daily/history.json             # past days: day number, track, subtopic, result
  .daily/pending/day-NNN/         # question.md, rubric.md or Test.java (not in the Issue; public repo, so not secret)
  lessons/<track>/day-NNN-<subtopic-slug>.md   # one lesson per day, kept forever
  answers/YYYY/MM/day-NNN-<track>.md | .java
  src/test/java/...               # moved tests for passed code answers
  pom.xml
  README.md                       # streak + days passed, updated by the Action
  .github/workflows/daily-question.yml
  .github/workflows/grade-answer.yml
  scripts/                        # small scripts the workflows call
```

### Tracks (one per weekday)

Mon Spring Boot and its modules · Tue data structures · Wed algorithms ·
Thu system design · Fri design patterns · Sat microservices · Sun Kafka.

The Saturday question uses the latest Spring or Kafka release notes once a week,
to keep the "stay up to date" goal.

### Flow 1: daily question (`daily-question.yml`)

- Trigger: cron `37 8,10,12 * * 1-5` (09:37 Tunis, weekdays), `7 10,12,14 * * 0,6` (11:07 Tunis, weekends), where the 2nd and 3rd times are backups that skip if the day already has a lesson, and manual `workflow_dispatch`.
- Pick today's track from the weekday, then a subtopic not used yet (from `history.json`).
- **Lesson first.** Ask Claude (`claude-sonnet-5-5`) for a lesson on the subtopic, saved to
  `lessons/<track>/day-NNN-<slug>.md`. Fixed structure:
  1. **Why it matters**: 2–3 lines, with a real backend situation.
  2. **Core idea**: short text plus at least one visual.
  3. **How it works**: step by step, with a visual for anything with flow, state or structure.
  4. **Java / Spring example**: small, runnable-looking code.
  5. **Common mistakes**: 3–5 bullets, the kind interviewers ask about.
  6. **Cheat sheet**: a table, for example complexity, trade-offs, or when to use X vs Y.
  - Visuals that GitHub renders without images: Mermaid (flowchart, sequence, state, class diagrams),
    Markdown tables, and ASCII drawings in code blocks for arrays, pointers, trees and memory layout.
  - Pick the visual by track: sequence diagrams for Kafka and microservices, flowcharts and boxes for
    system design, ASCII step traces for data structures and algorithms, class diagrams for patterns.
  - Check every Mermaid block with `mermaid-cli` before committing. If one fails, ask Claude once
    to fix it, then fall back to ASCII.
- **Question second.** The question must be answerable from the lesson plus some thinking. It must not
  be a copy of the lesson example. Ask Claude for a JSON object: `{type: "code"|"theory", title, question, rubric | junitTest, methodSignature}`.
  - Code questions: one method, about 10 lines max. Claude also writes the JUnit 5 test class.
  - Theory questions: answer fits in about 5–8 sentences. Claude also writes a 10-point rubric.
- Save to `.daily/pending/day-NNN/` and commit (author: the Actions bot, so it does **not** count as a user commit).
- Open an Issue: title `Day NNN · <Track> · <title>`, label `daily`. Body order:
  link to the lesson file → 3-line lesson summary → question → how to answer.
  GitHub mobile sends the push notification (the owner watches the repo).

### Flow 2: grade answer (`grade-answer.yml`)

- Trigger: `issue_comment` `created`. Run only if the Issue has label `daily`, is open,
  and `comment.user.login == github.repository_owner`.
- Parse the comment:
  - Code question: take the first ```` ```java ```` block. Put it into the method stub, run `mvn -q test` for that test only.
  - Theory question: send question + rubric + answer to Claude. Pass = score 7/10 or more.
- **Fail:** reply on the Issue with test output or Claude's feedback. The owner comments again.
- **Pass:**
  1. Write `answers/YYYY/MM/day-NNN-<track>.md` (question, answer, score/feedback). For code, the class goes to
     `src/main/java/daily/dayNNN/` and the test moves to `src/test/java/daily/dayNNN/`, so the build keeps compiling;
     the answer file links to it. (Planner's call: an answer `.java` outside `src/` could not run with its test.)
  2. Commit with the owner's name and noreply email (repo variables `OWNER_NAME`, `OWNER_EMAIL`), push to `main`.
  3. Update `history.json` and the README streak in the same commit.
  4. Reply "Passed ✅" with a link to the commit, then close the Issue.
- Permissions: `contents: write`, `issues: write`.

### Missed days

The Issue stays open and can still be answered later. A new Issue opens the next day anyway.
The streak counts consecutive days with a pass on that day's own date.

## Builder's calls (not discussed with the owner)

- How to put the method into the stub (simple template with a marker is enough).
- Which release notes feed to read on Saturdays (spring.io blog RSS is a good start).
- Prompt wording and JSON parsing; retry once if Claude returns bad JSON.
- Script language for `scripts/` (bash + `jq`, or a small Java/Node script).
- The `/skip` command below (my proposal, not discussed).

## Open risk

- Java code in comments typed on the GitHub mobile app is untested. Check it on day one.
- Mermaid may not render inside the GitHub mobile app's file viewer. If not, open the lesson link in
  the phone browser (github.com renders it). Check on day one.
- Claude-written tests can be wrong. If a test looks wrong, the owner can comment `/skip` to close the day without a commit.
