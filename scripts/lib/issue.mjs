import { pad3 } from "./repoFiles.mjs";

const titleCase = (track) => track.split("-").map((word) => word[0].toUpperCase() + word.slice(1)).join(" ");

export const issueTitle = (day, track, title) => `Day ${pad3(day)} · ${titleCase(track)} · ${title}`;

export function parseDayFromTitle(title) {
  const match = /^Day (\d+) ·/.exec(title);
  return match ? Number(match[1]) : null;
}

const LETTERS = ["A", "B", "C", "D"];
const LEVELS = ["Easy", "Medium", "Hard"];

export function quizQuestion(questions, index) {
  const item = questions[index];
  const level = item.reviewId
    ? ` · Review · from day ${pad3(item.fromDay)}`
    : !item.fromDay && questions.filter((q) => !q.fromDay).length === LEVELS.length
      ? ` · ${LEVELS[index]}`
      : "";
  const choices = item.choices ? `\n\n${item.choices.map((choice, i) => `- **${LETTERS[i]}.** ${choice}`).join("\n")}` : "";
  const how = { choice: "Reply with A, B, C or D.", explain: "Reply in 2–3 sentences." }[item.kind] ?? "Reply with the missing text.";
  return `### Question ${index + 1} of ${questions.length}${level}\n\n${item.prompt}${choices}\n\n${how} Or reply \`skip\` to see the answer.`;
}

const HOW_IT_WORKS = `## How it works\n\nAnswer one question per comment. A wrong answer gets ❌ and you try again. A right answer gets ✅ and the next question. \`skip\` shows the answer and moves on. The Issue closes when every question is done.`;

function quizBody({ lessonUrl, summary, questions }) {
  return [`Lesson: ${lessonUrl}`, summary, quizQuestion(questions, 0), HOW_IT_WORKS].join("\n\n") + "\n";
}

export function recapBody({ stats, lessonLinks, questions }) {
  const weakest = stats.weakestTrack ? titleCase(stats.weakestTrack) : "none";
  const week = `## Your week\n\n- Passed: ${stats.passed}\n- Skipped: ${stats.skipped}\n- Missed questions: ${stats.misses}\n- Weakest track: ${weakest}`;
  const links = `## Lessons this week\n\n${lessonLinks.map((l) => `- [${l.title}](${l.url})`).join("\n")}`;
  return [week, links, quizQuestion(questions, 0), HOW_IT_WORKS].join("\n\n") + "\n";
}


export function issueBody({ lessonUrl, summary, question, type, methodSignature, questions }) {
  if (type === "quiz") return quizBody({ lessonUrl, summary, questions });
  const howToAnswer =
    type === "code"
      ? `Reply with one \`\`\` code block. Send only the method \`${methodSignature}\` (\`java.util.*\` and \`java.util.stream.*\` are imported for you), or the full class with your own imports.`
      : "Reply in 5–8 sentences.";
  return [
    `Lesson: ${lessonUrl}`,
    summary,
    `## Question\n\n${question}`,
    `## How to answer\n\n${howToAnswer}\n\nIf the question is broken, reply \`/skip\`.`,
  ].join("\n\n") + "\n";
}
