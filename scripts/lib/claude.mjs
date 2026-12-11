import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { ASCII_DIAGRAMS_SYSTEM, BLANK_SYSTEM, FIX_DIAGRAMS_SYSTEM, GRADE_SYSTEM, LESSON_SYSTEM, QUIZ_SYSTEM, blankPrompt, fixDiagramsPrompt, gradePrompt, lessonPrompt, quizPrompt } from "./prompts.mjs";

const SONNET = "claude-sonnet-5-5";
const HAIKU = "claude-haiku-5-5";
const MAX_TOKENS = 16000;
const MAX_TITLE_LENGTH = 60;
const QUIZ_KINDS = ["choice", "choice", "choice", "blank", "blank"];

export class RefusalError extends Error {
  constructor() {
    super("Claude refused the request");
    this.name = "RefusalError";
  }
}

export const QuizSchema = z.object({
  title: z.string(),
  summary: z.string(),
  questions: z.array(
    z.object({
      kind: z.enum(["choice", "blank"]),
      prompt: z.string(),
      choices: z.array(z.string()).nullable(),
      answer: z.string(),
      accepted: z.array(z.string()),
      explanation: z.string(),
    }),
  ),
});

const BlankSchema = z.object({ correct: z.boolean() });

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

export async function writeQuiz(client, input) {
  const quiz = await haikuParsed(client, QuizSchema, QUIZ_SYSTEM, quizPrompt(input));
  if (quiz.title.length > MAX_TITLE_LENGTH) quiz.title = quiz.title.slice(0, MAX_TITLE_LENGTH - 1) + "…";
  const kinds = quiz.questions.map((item) => item.kind);
  if (kinds.join() !== QUIZ_KINDS.join()) throw new Error(`Quiz needs 3 choice then 2 blank questions, got ${kinds.join(", ")}`);
  for (const [index, item] of quiz.questions.entries()) {
    const n = index + 1;
    if (item.kind === "choice") {
      item.answer = item.answer.trim().toUpperCase();
      if (item.choices?.length !== 4 || !/^[A-D]$/.test(item.answer)) throw new Error(`Question ${n} needs 4 choices and a letter answer`);
    } else if (!item.prompt.includes("____") || !item.answer.trim()) {
      throw new Error(`Question ${n} needs a ____ gap and an expected answer`);
    }
  }
  return { type: "quiz", ...quiz };
}

export async function checkBlank(client, input) {
  const { correct } = await haikuParsed(client, BlankSchema, BLANK_SYSTEM, blankPrompt(input));
  return correct;
}

export function gradeTheory(client, input) {
  return haikuParsed(client, GradeSchema, GRADE_SYSTEM, gradePrompt(input));
}
