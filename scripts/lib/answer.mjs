import { javaPackage, pad3 } from "./repoFiles.mjs";

const MIN_THEORY_LENGTH = 40;

export function parseAnswer(body, type) {
  const text = body.replace(/\r\n/g, "\n");
  if (text.split("\n")[0].trim().toLowerCase() === "/skip") return { kind: "skip" };
  if (type === "quiz") return parseQuiz(text);
  if (type === "code") {
    const code = extractCode(text);
    return code ? { kind: "code", code } : { kind: "invalid", reason: "No Java code found. Put your method or class in a ``` block." };
  }
  const trimmed = text.trim();
  return trimmed.length < MIN_THEORY_LENGTH
    ? { kind: "invalid", reason: `Theory answer is too short (minimum ${MIN_THEORY_LENGTH} characters)` }
    : { kind: "theory", text: trimmed };
}

// Phone keyboards often drop the language tag, put code on the fence line, or skip the fence entirely.
function extractCode(text) {
  const fenced = text.match(/```(?:java\b)?([\s\S]*?)```/i);
  const code = fenced ? fenced[1] : text.replace(/^\s*\/answer[^\n]*/i, "").replace(/^`+|`+$/g, "");
  const trimmed = code.trim();
  return trimmed.includes("{") ? trimmed : null;
}

export function sourceFile({ day, className, code }) {
  const path = `src/main/java/daily/day${pad3(day)}/${className}.java`;
  const pkg = `package ${javaPackage(day)};`;
  if (new RegExp(`\\b(class|record|interface|enum)\\s+${className}\\b`).test(code)) {
    return { path, content: `${pkg}\n\n${code.replace(/^\s*package\s+[\w.]+\s*;\s*/m, "")}\n` };
  }
  return {
    path,
    content: `${pkg}\n\nimport java.util.*;\nimport java.util.stream.*;\n\npublic class ${className} {\n${code}\n}\n`,
  };
}

const QUIZ_SIZE = 5;

function parseQuiz(text) {
  const answers = [];
  for (const line of text.split("\n")) {
    const match = /^\s*q?([1-5])\s*[.):=-]?\s*(.+?)\s*$/i.exec(line);
    if (match && answers[match[1] - 1] === undefined) answers[match[1] - 1] = match[2].replace(/^`+|`+$/g, "").trim();
  }
  const missing = Array.from({ length: QUIZ_SIZE }, (_, i) => i + 1).filter((n) => !answers[n - 1]);
  return missing.length
    ? { kind: "invalid", reason: `Missing answers for: ${missing.join(", ")}. Reply with one line per question, like \`1 B\`.` }
    : { kind: "quiz", answers };
}

const normalizeBlank = (value) => value.replace(/`/g, "").replace(/\s+/g, "").replace(/;$/, "").toLowerCase();

export const choiceLetter = (value) => /^\(?([a-d])\b/i.exec(value)?.[1].toUpperCase() ?? null;

export const blankMatches = (value, item) => [item.answer, ...item.accepted].some((expected) => normalizeBlank(expected) === normalizeBlank(value));
