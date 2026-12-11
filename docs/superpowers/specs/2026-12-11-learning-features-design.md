# Learning features: faster replies, /why, spaced repetition, weekly recap, interview mode

Date: 2026-12-11. Status: approved picks, builder-checked, waiting for doc approval.

## Intent

The daily quiz works end to end (3 questions, answered one by one from the phone in a GitHub Issue).
The owner wants it to teach better and feel faster:

- remember what was learned (review of missed questions),
- ask for more explanation when an answer is unclear,
- see the week as a whole,
- practise the way real Java / Spring interviews ask,
- get bot replies faster.

## Goals

1. Grade replies in about 7–9 s instead of about 15 s.
2. `/why` follow-up answered by Claude in simple English with one extra example.
3. Missed or skipped questions come back later (spaced repetition).
4. A Sunday recap Issue with weekly stats and 5 review questions.
5. Interview-style wording, plus one "explain in 2–3 sentences" question on Saturdays.

## Non-goals

- Our own server or webhook (Cloudflare Worker etc.) for sub-second replies.
- Push notifications for bot replies (GitHub mobile does not push them; out of our control).
- Reviews or `/why` on closed Issues.
- Any change to the old `code` / `theory` question paths (kept only for compatibility).

## Anti-goals

- More typing on the phone for normal days. Only the Saturday "explain" question needs sentences.
- Losing the owner's contribution commit to save seconds.
- A quiz that grows without limit: at most 2 review questions per day.

## Constraints

- GitHub Actions only, existing workflows `daily-question.yml` and `grade-answer.yml`, concurrency group `repo-write`.
- Node 22 ESM, `@anthropic-ai/sdk`, zod. Haiku `claude-haiku-5-5` for quiz, grading, `/why`. Sonnet only for lessons.
- Grader runs only for the repo owner's comments on open Issues labeled `daily`. Untrusted text reaches scripts only through env vars; Claude prompts wrap user text in tags and treat it as data.
- All text the reader sees uses simple English (existing `SIMPLE_ENGLISH` rules).
- Times are `Africa/Tunis`.

## Approaches considered

- **Speed:** (a) trim the Actions job and reply before committing — picked; (b) own webhook server for ~1 s replies — rejected: new hosting, secrets and failure modes for ~6 s gain.
- **Recap:** (a) separate Sunday Issue next to the Kafka quiz — picked; (b) replace Sunday's Kafka quiz — rejected: Kafka would drop to every other week.
- **Wrong-first-try tracking:** (a) save a `missed` flag with a bot commit after the ❌ reply — picked; (b) track only skips — rejected: most forgetting shows up as wrong first tries.

## Design

### 1. Faster replies (`grade-answer.yml`)

- `actions/setup-node` gets `cache: npm`.
- `actions/setup-java` runs only when a code question is pending: `if: hashFiles('.daily/pending/**/*Test.java') != ''`.
- For statuses `partial` (and the new `missed`, see 3), the workflow posts the reply first, then commits and pushes as the bot.
- `pass` keeps today's order: commit as owner, push, then reply and close.
- If the push after an early reply fails, the job fails; the owner answers the same question again and is graded again. Accepted.

### 2. `/why`

- A comment whose first line starts with `/why` (case-insensitive) is a question, not an answer. Forms: `/why`, `/why 2`, `/why <free text>`, `/why 2 <free text>`.
- Target question: the number given, else the last answered or skipped question, else question 1.
- If the target question is not answered yet, the reply explains the concept but must not reveal the answer.
- Claude Haiku input: the question (prompt, choices), the correct answer and explanation (only if already answered/skipped), the owner's text, and the lesson Markdown. *(My call)* The lesson is the question's own source: today's lesson for new questions, the `fromDay` lesson for review and recap questions. Output: plain Markdown text, simple English, one extra concrete example, at most about 150 words.
- New status `why`: reply only, no writes, no commit, no effect on score or state.
- Works for quiz days only. On other types it replies "`/why` works on quiz days only."

### 3. Spaced repetition

- New file `.daily/review.json`: a list of review items:
  `{ id, fromDay, track, question (the full quiz item), dueDate, stage }`. `id` = `d<day>q<n>`.
- Stages: stage 1 is due 3 days after the miss, stage 2 is due 10 days after stage 1 is answered right. Right at stage 2 removes the item. Wrong-first-try or skip at any stage puts it back to stage 1, due in 3 days.
- **Entering the list:** a question goes in when it is skipped, or answered wrong on the first try. To know "first try", the quiz state stores `missed: true` for the current question when a wrong answer arrives; this write is a bot commit with new status `missed` (reply first, then commit). Later wrong answers on the same question do not write again (status stays `fail`).
- **Daily quiz:** after the 3 new questions, `daily.mjs` appends up to 2 review items whose `dueDate <= today`, oldest due first. They render as "Review · from day 004" instead of Easy/Medium/Hard. The pending `question.json` stores them with `reviewId`.
- **Grading:** review questions are graded like any other question, including a `missed` write on a wrong first try. When the day finishes (passed or all questions skipped), `review.json` is updated: new misses added, review items moved to their next stage, reset or removed. *(My call)* The pass rule counts all questions on the day, new and review: 1 or more correct passes, 0 correct closes as `skipped`. Misses on an all-skipped day still enter the review list.
- *(My call)* `dueDate` counts from the date the question was graded (the finish date), not the Issue date.
- *(My call)* When picking due items, skip any `id` that is already in an open pending `question.json`, so one item is never asked twice at the same time.
- Review items that are not due stay in the file. A day closed with `/skip` (broken quiz) adds nothing.
- *(My call)* Each result in `answers.json` keeps `missed: true|false`, and the history entry gets `misses` (count of skipped + wrong-first-try questions) when the day finishes. The recap reads its stats from `history.json` only.

### 4. Weekly recap (Sunday)

- The Sunday run of `daily.mjs` creates the normal Kafka day first (day N), then a second day entry (day N+1) with `track: "weekly-recap"` and its own Issue: `Day NNN · Weekly Recap · Week 50`. *(My call)* If any step for the Kafka day fails, the run fails and no recap is created. The workflow opens one Issue per entry in a small list file written by `daily.mjs`.
- *(My call)* "The week" = history entries dated in the 6 days before today (Monday to Saturday). Today's Kafka day is not in the recap.
- The recap day has no lesson file. Its Issue body has: stats for the last 7 days (days passed, days skipped, questions skipped or missed, weakest track = most misses), links to the week's lessons, then question 1.
- Questions: 5 `choice` items written by Haiku from the week's lessons (new prompt `RECAP_SYSTEM`), one by one, same grading flow and pass rule. Passing commits as the owner like any day. *(My call)* Each recap item stores `fromDay` and `track` of its source lesson; a missed recap question enters the review list with that track.
- `weekly-recap` is not in `TRACKS`, so it never affects subtopic choice. It counts in "Days passed" and the streak like any passed day.
- If the week has no lessons, no recap is created.

### 5. Interview mode

- `QUIZ_SYSTEM`: questions are phrased the way a real interviewer asks ("How would you…", "What happens when…", "Why would you choose…").
- On Saturdays (`microservices` track) question 3 has kind `explain` instead of `blank`: "Explain in 2–3 sentences: …". It has a `rubric` and a `modelAnswer`. Graded by `gradeTheory` (Haiku), pass at 7/10. Wrong: reply shows the score and one hint from the feedback, no answer. `skip` shows the model answer.
- Quiz validation accepts `[choice, choice, explain]` only on Saturdays, `[choice, choice, blank]` on other days.
- *(My call)* A score under 7 on the first try sets `missed` like any wrong answer. An `explain` item can enter the review list and come back on any day; it is graded the same way there.

## Data changes

- `.daily/pending/day-NNN/answers.json`: `{ results: [...], missed?: true }` (missed applies to the current question).
- `.daily/review.json`: new, starts as `[]`.
- `question.json` items may have `reviewId`; `explain` items have `rubric` and `modelAnswer`.
- History entries for recap days use `track: "weekly-recap"`.

## Left to the builder

- Exact Markdown of `/why` and recap replies, within the rules above.
- How stats are computed from history and pending/answers files, as long as the numbers above are shown.
- Test structure, following the existing `node --test` files.
