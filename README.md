# Daily Learning

[![CI](https://github.com/chahid404/daily-learning/actions/workflows/ci.yml/badge.svg)](https://github.com/chahid404/daily-learning/actions/workflows/ci.yml)
[![Daily question](https://github.com/chahid404/daily-learning/actions/workflows/daily-question.yml/badge.svg)](https://github.com/chahid404/daily-learning/actions/workflows/daily-question.yml)
![Java 21](https://img.shields.io/badge/Java-21-orange)
![Node 22](https://img.shields.io/badge/Node-22-green)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

One lesson and one question every day on Java, Spring Boot, data structures, algorithms,
system design, design patterns, microservices and Kafka. I answer from my phone in a GitHub Issue.
A passed answer becomes a commit in this repo.

- **Lessons** with diagrams: [`lessons/`](lessons)
- **My passed answers**: [`answers/`](answers) and Java solutions with tests in [`src/`](src)
- **Daily questions**: [Issues labeled `daily`](https://github.com/chahid404/daily-learning/issues?q=label%3Adaily)

## Progress

<!-- stats:start -->
Streak: 0

Days passed: 0

- kafka: 0
- spring-boot: 0
- data-structures: 0
- algorithms: 0
- system-design: 0
- design-patterns: 0
- microservices: 0
<!-- stats:end -->

## How it works

```mermaid
sequenceDiagram
    participant Cron as GitHub Actions (08:00)
    participant Claude as Claude API
    participant Repo as Repo
    participant Me as Me (GitHub mobile)
    Cron->>Claude: weekday track + next subtopic
    Claude-->>Cron: lesson (Markdown + diagrams) and question
    Cron->>Repo: commit lesson (bot)
    Cron->>Me: open Issue → push notification
    Me->>Cron: answer as an Issue comment
    alt code question
        Cron->>Cron: run JUnit tests with Maven
    else theory question
        Cron->>Claude: grade against rubric (pass ≥ 7/10)
    end
    alt pass
        Cron->>Repo: commit my answer (as me) + update streak
        Cron->>Me: "Passed ✅", close Issue
    else fail
        Cron->>Me: feedback, try again
    end
```

1. **Daily question** ([`daily-question.yml`](.github/workflows/daily-question.yml)): picks today's track,
   asks Claude Sonnet for a lesson and Claude Haiku for a question, checks every Mermaid diagram with
   `mermaid-cli`, commits the lesson and opens an Issue.
2. **Grade answer** ([`grade-answer.yml`](.github/workflows/grade-answer.yml)): runs only for the repo owner's
   comments on open `daily` Issues. Code answers must pass the JUnit test. Theory answers are graded
   against a rubric. Comment `/skip` if a question is broken.

## Weekly tracks

| Day | Track | Question type |
|---|---|---|
| Monday | Spring Boot and its modules | code or theory |
| Tuesday | Data structures | code |
| Wednesday | Algorithms | code |
| Thursday | System design | theory |
| Friday | Design patterns | code or theory |
| Saturday | Microservices (every second week: latest Spring news) | theory |
| Sunday | Kafka | theory |

Subtopics live in [`topics.yml`](topics.yml), from basics to advanced. After a full round, the track starts
again with harder questions.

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
