import { pad3 } from "./repoFiles.mjs";

const titleCase = (track) => track.split("-").map((word) => word[0].toUpperCase() + word.slice(1)).join(" ");

export const issueTitle = (day, track, title) => `Day ${pad3(day)} · ${titleCase(track)} · ${title}`;

export function parseDayFromTitle(title) {
  const match = /^Day (\d+) ·/.exec(title);
  return match ? Number(match[1]) : null;
}

const LETTERS = ["A", "B", "C", "D"];

function quizBody({ lessonUrl, summary, questions }) {
  const items = questions.map((item, index) => {
    const choices = item.choices ? `\n\n${item.choices.map((choice, i) => `- **${LETTERS[i]}.** ${choice}`).join("\n")}` : "";
    return `### ${index + 1}. ${item.kind === "choice" ? "Choose one" : "Fill in the blank"}\n\n${item.prompt}${choices}`;
  });
  const example = questions.map((item, index) => `${index + 1} ${item.kind === "choice" ? "B" : "your answer"}`).join("\n");
  return [
    `Lesson: ${lessonUrl}`,
    summary,
    `## Questions\n\n${items.join("\n\n")}`,
    `## How to answer\n\nReply with one line per question, number first:\n\n\`\`\`text\n${example}\n\`\`\`\n\nYou pass with ${QUIZ_PASS} of ${questions.length} correct. If the quiz is broken, reply \`/skip\`.`,
  ].join("\n\n") + "\n";
}

export const QUIZ_PASS = 4;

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
