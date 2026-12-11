import { javaPackage, pad3 } from "./repoFiles.mjs";

const MIN_THEORY_LENGTH = 40;

export function parseAnswer(body, type) {
  const text = body.replace(/\r\n/g, "\n");
  if (text.split("\n")[0].trim().toLowerCase() === "/skip") return { kind: "skip" };
  if (type === "code") {
    const block = text.match(/```java[ \t]*\n([\s\S]*?)\n?```/i);
    return block ? { kind: "code", code: block[1] } : { kind: "invalid", reason: "No java code block found" };
  }
  const trimmed = text.trim();
  return trimmed.length < MIN_THEORY_LENGTH
    ? { kind: "invalid", reason: `Theory answer is too short (minimum ${MIN_THEORY_LENGTH} characters)` }
    : { kind: "theory", text: trimmed };
}

export function sourceFile({ day, className, code }) {
  return {
    path: `src/main/java/daily/day${pad3(day)}/${className}.java`,
    content: `package ${javaPackage(day)};\n\nimport java.util.*;\nimport java.util.stream.*;\n\npublic class ${className} {\n${code}\n}\n`,
  };
}
