import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { ASCII_DIAGRAMS_SYSTEM, FIX_DIAGRAMS_SYSTEM, FORCED_TYPE, GRADE_SYSTEM, LESSON_SYSTEM, QUESTION_SYSTEM, fixDiagramsPrompt, gradePrompt, lessonPrompt, questionPrompt } from "./prompts.mjs";

const SONNET = "claude-sonnet-5-5";
const HAIKU = "claude-haiku-5-5";
const MAX_TOKENS = 16000;
const MAX_TITLE_LENGTH = 60;
const ALLOWED_IMPORT = /^import (static )?(org\.junit\.|java\.)/;

export class RefusalError extends Error {
  constructor() {
    super("Claude refused the request");
    this.name = "RefusalError";
  }
}

export const QuestionSchema = z.object({
  type: z.enum(["code", "theory"]),
  title: z.string(),
  question: z.string(),
  summary: z.string(),
  rubric: z.string().nullable(),
  className: z.string().nullable(),
  methodSignature: z.string().nullable(),
  junitTest: z.string().nullable(),
});

const GradeSchema = z.object({
  score: z.number().int().min(0).max(10),
  feedback: z.string(),
});

export async function sonnetText(client, system, userContent) {
  const response = await client.beta.messages.create({
    model: SONNET,
    max_tokens: MAX_TOKENS,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system,
    messages: [{ role: "user", content: userContent }],
  });
  if (response.stop_reason === "refusal") throw new RefusalError();
  if (response.stop_reason === "max_tokens") throw new Error("Claude output was cut off at max_tokens");
  const text = response.content
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("");
  if (!text.trim()) throw new Error("Claude returned no text");
  return text;
}

async function haikuParsed(client, schema, system, userContent) {
  for (let attempt = 0; attempt < 2; attempt++) {
    let response;
    try {
      response = await client.messages.parse({
        model: HAIKU,
        max_tokens: MAX_TOKENS,
        system,
        messages: [{ role: "user", content: userContent }],
        output_config: { format: zodOutputFormat(schema) },
      });
    } catch (error) {
      if (attempt === 1) throw error;
      continue;
    }
    if (response.stop_reason === "refusal") throw new RefusalError();
    if (response.parsed_output) return response.parsed_output;
  }
  throw new Error("Claude returned invalid structured output twice");
}

export function writeLesson(client, input) {
  return sonnetText(client, LESSON_SYSTEM, lessonPrompt(input));
}

export function fixDiagrams(client, md, errors) {
  return sonnetText(client, FIX_DIAGRAMS_SYSTEM, fixDiagramsPrompt(md, errors));
}

export function asciiDiagrams(client, md) {
  return sonnetText(client, ASCII_DIAGRAMS_SYSTEM, md);
}

export async function writeQuestion(client, input) {
  const question = await haikuParsed(client, QuestionSchema, QUESTION_SYSTEM, questionPrompt(input));
  if (question.title.length > MAX_TITLE_LENGTH) question.title = question.title.slice(0, MAX_TITLE_LENGTH - 1) + "…";
  const forcedType = FORCED_TYPE[input.track];
  if (forcedType && question.type !== forcedType) {
    throw new Error(`Track ${input.track} needs a ${forcedType} question, got ${question.type}`);
  }
  if (question.type === "code") {
    if (!question.className || !question.methodSignature || !question.junitTest) {
      throw new Error("Code question is missing className, methodSignature or junitTest");
    }
    if (!/^[A-Z]\w*$/.test(question.className)) throw new Error(`Invalid className: ${question.className}`);
    if (!question.junitTest.includes(`class ${question.className}Test`)) {
      throw new Error(`junitTest must declare class ${question.className}Test`);
    }
    const badImport = question.junitTest.split("\n").map((line) => line.trim()).find((line) => line.startsWith("import ") && !ALLOWED_IMPORT.test(line));
    if (badImport) throw new Error(`junitTest has a disallowed import: ${badImport}`);
  } else if (!question.rubric) {
    throw new Error("Theory question is missing a rubric");
  }
  return question;
}

export function gradeTheory(client, input) {
  return haikuParsed(client, GradeSchema, GRADE_SYSTEM, gradePrompt(input));
}
