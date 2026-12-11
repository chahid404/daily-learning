import { javaPackage, pad3 } from "./repoFiles.mjs";

const MIN_THEORY_LENGTH = 40;

export function parseAnswer(body, type) {
  const text = body.replace(/\r\n/g, "\n");
  if (text.split("\n")[0].trim().toLowerCase() === "/skip") return { kind: "skip" };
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
