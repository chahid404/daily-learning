import { javaPackage, pad3 } from "./repoFiles.mjs";

const MIN_THEORY_LENGTH = 40;

export function parseAnswer(body, type) {
  const text = body.replace(/\r\n/g, "\n");
  const why = /^\s*\/why\b[ \t]*(\d+)?[ \t]*([\s\S]*)$/i.exec(text);
  if (why) return { kind: "why", number: why[1] ? Number(why[1]) : null, text: why[2].trim() };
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

function parseQuiz(text) {
  const full = text.replace(/^\s*\/answer\b/i, "").replace(/```\w*/g, "").trim();
  const line = full
    .split("\n")
    .map((part) => part.replace(/`/g, "").trim())
    .find(Boolean);
  return line ? { kind: "quiz", text: line, full } : { kind: "invalid", reason: "Empty reply. Send your answer, or `skip`." };
}

const normalizeBlank = (value) => value.replace(/`/g, "").replace(/\s+/g, "").replace(/;$/, "").toLowerCase();

export const choiceLetter = (value) => /^\(?([a-d])\b/i.exec(value)?.[1].toUpperCase() ?? null;

export const blankMatches = (value, item) => [item.answer, ...item.accepted].some((expected) => normalizeBlank(expected) === normalizeBlank(value));
