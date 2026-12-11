import { pad3 } from "./repoFiles.mjs";

const titleCase = (track) => track.split("-").map((word) => word[0].toUpperCase() + word.slice(1)).join(" ");

export const issueTitle = (day, track, title) => `Day ${pad3(day)} · ${titleCase(track)} · ${title}`;

export function parseDayFromTitle(title) {
  const match = /^Day (\d+) ·/.exec(title);
  return match ? Number(match[1]) : null;
}

export function issueBody({ lessonUrl, summary, question, type, methodSignature }) {
  const howToAnswer =
    type === "code"
      ? `Reply with one \`\`\`java block containing the full method \`${methodSignature}\`. You cannot add imports: \`java.util.*\` and \`java.util.stream.*\` are already imported.`
      : "Reply in 5–8 sentences.";
  return [
    `Lesson: ${lessonUrl}`,
    summary,
    `## Question\n\n${question}`,
    `## How to answer\n\n${howToAnswer}\n\nIf the question is broken, reply \`/skip\`.`,
  ].join("\n\n") + "\n";
}
