# Daily Learning

[![CI](https://github.com/chahid404/daily-learning/actions/workflows/ci.yml/badge.svg)](https://github.com/chahid404/daily-learning/actions/workflows/ci.yml)
[![Daily question](https://github.com/chahid404/daily-learning/actions/workflows/daily-question.yml/badge.svg)](https://github.com/chahid404/daily-learning/actions/workflows/daily-question.yml)
![Java 21](https://img.shields.io/badge/Java-21-orange)
![Node 22](https://img.shields.io/badge/Node-22-green)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

One lesson and a 3-question quiz every day on Java, Spring Boot, data structures, algorithms,
system design, design patterns, microservices and Kafka. I answer from my phone in a GitHub Issue.
A passed answer becomes a commit in this repo.

- **Lessons** with diagrams: [`lessons/`](lessons)
- **My passed answers**: [`answers/`](answers) and Java solutions with tests in [`src/`](src)
- **Daily questions**: [Issues labeled `daily`](https://github.com/chahid404/daily-learning/issues?q=label%3Adaily)

## Progress

<!-- stats:start -->
Streak: 0

Days passed: 5

- kafka: 0
- spring-boot: 1
- data-structures: 0
- algorithms: 0
- system-design: 0
- design-patterns: 3
- microservices: 1
<!-- stats:end -->

## How it works

```mermaid
sequenceDiagram
    participant Cron as GitHub Actions (09:37 weekdays, 11:07 weekends)
    participant Claude as Claude API
    participant Repo as Repo
    participant Me as Me (GitHub mobile)
    Cron->>Claude: weekday track + next subtopic
    Claude-->>Cron: lesson (Markdown + diagrams) and 3-question quiz
    Cron->>Repo: commit lesson (bot)
    Cron->>Me: open Issue → push notification
    loop each question (easy, medium, hard)
        Me->>Cron: answer, or skip
        opt blank answer does not match the key
            Cron->>Claude: is it the same answer?
        end
        Cron->>Me: ❌ try again, or ✅ / skip + explanation and the next question
    end
    Cron->>Repo: commit my answers (as me) + update streak
    Cron->>Me: "Done ✅", close Issue
```

1. **Daily question** ([`daily-question.yml`](.github/workflows/daily-question.yml)): picks today's track,
   asks Claude Sonnet for a lesson and Claude Haiku for a 3-question quiz (easy, medium, hard), checks every Mermaid diagram with
   `mermaid-cli`, commits the lesson and opens an Issue.
2. **Grade answer** ([`grade-answer.yml`](.github/workflows/grade-answer.yml)): runs only for the repo owner's
   comments on open `daily` Issues. Answer one question per comment (`B`, `@Bean`). A wrong answer gets ❌
   and you try again; a right one gets ✅ and the next question. `skip` shows the answer and moves on. When every
   question is done, the Issue closes and the answers are committed as me. Comment `/skip` if a quiz is broken.
3. **`/why`**: comment `/why`, `/why 2` or `/why <your question>` to get a short extra explanation from
   Claude. It never gives away the answer to a question you have not finished.
4. **Review questions**: a question you get wrong at first or skip comes back in a later quiz, 3 days later and
   then 10 days later, labeled "Review · from day NNN". At most 2 per day.
5. **Sunday recap**: on Sundays a second Issue opens with your week (passed, skipped, missed, weakest track)
   and 5 questions about the week's lessons.
6. **Interview style**: questions are phrased like an interviewer would ask them. On Saturdays the hard
   question asks you to explain in 2–3 sentences; Claude scores it and passes at 7/10.

## Weekly tracks

| Day | Track |
|---|---|
| Monday | Spring Boot and its modules |
| Tuesday | Data structures |
| Wednesday | Algorithms |
| Thursday | System design |
| Friday | Design patterns |
| Saturday | Microservices (every second week: latest Spring news) |
| Sunday | Kafka |

Subtopics live in [`topics.yml`](topics.yml), from basics to advanced. After a full round, the track starts
again with harder quizzes.

Every lesson has the same parts: **Why it matters · Core idea · How it works · Java / Spring example ·
Common mistakes · Cheat sheet**.

## Run your own copy

1. Fork or copy this repo and make it public (Actions minutes are free on public repos).
2. Clear `lessons/`, `answers/`, `src/` and set `.daily/history.json` to `[]`.
3. In **Settings → Secrets and variables → Actions** add:
   - secret `ANTHROPIC_API_KEY`
   - variable `OWNER_NAME` (your name for answer commits)
   - variable `OWNER_EMAIL` (your GitHub noreply email, so commits count on your profile)
4. **Watch → All activity** on the repo and turn on push notifications in the GitHub mobile app.
5. Run **Actions → Daily question → Run workflow** once to get the first Issue.

Expected Claude API cost is about $1.5 per month.

## Development

```bash
npm ci
npm test
```

Java answers build with `mvn -B verify` (Java 21, JUnit 5).

```
.github/workflows/   daily-question, grade-answer, CI
scripts/daily.mjs    daily job entry
scripts/grade.mjs    grading job entry
scripts/lib/         schedule, Claude calls, Mermaid check, answer parsing, Maven runner, grading flow
scripts/test/        node:test suites
topics.yml           subtopics per track
.daily/              history and pending questions
docs/                design and build plan
```

## License

[MIT](LICENSE)
