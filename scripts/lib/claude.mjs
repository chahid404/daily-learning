import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { ASCII_DIAGRAMS_SYSTEM, BLANK_SYSTEM, RECAP_SYSTEM, WHY_SYSTEM, recapPrompt, whyPrompt, FIX_DIAGRAMS_SYSTEM, GRADE_SYSTEM, LESSON_SYSTEM, QUIZ_SYSTEM, blankPrompt, fixDiagramsPrompt, gradePrompt, lessonPrompt, quizPrompt } from "./prompts.mjs";

const SONNET = "claude-sonnet-5-5";
const HAIKU = "claude-haiku-5-5";
const MAX_TOKENS = 16000;
const MAX_TITLE_LENGTH = 60;
const QUIZ_KINDS = ["choice", "choice", "blank"];
const EXPLAIN_QUIZ_KINDS = ["choice", "choice", "explain"];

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
      kind: z.enum(["choice", "blank", "explain"]),
      prompt: z.string(),
      choices: z.array(z.string()).nullable(),
      answer: z.string(),
      accepted: z.array(z.string()),
      explanation: z.string(),
      rubric: z.string().nullable(),
      modelAnswer: z.string().nullable(),
    }),
  ),
});

const BlankSchema = z.object({ correct: z.boolean() });

const WhySchema = z.object({ text: z.string() });

const RECAP_SIZE = 5;
const RecapSchema = z.object({
  title: z.string(),
  summary: z.string(),
  questions: z.array(
    z.object({
      kind: z.enum(["choice"]),
      prompt: z.string(),
      choices: z.array(z.string()),
      answer: z.string(),
      accepted: z.array(z.string()),
      explanation: z.string(),
      fromDay: z.number().int(),
    }),
  ),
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

// Claude tends to put the correct option in the same position, so the code decides the position.
function shuffleChoices(item, random = Math.random) {
  const correct = item.choices["ABCD".indexOf(item.answer)];
  const choices = [...item.choices];
  for (let i = choices.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [choices[i], choices[j]] = [choices[j], choices[i]];
  }
  item.choices = choices;
  item.answer = "ABCD"[choices.indexOf(correct)];
}

export async function writeQuiz(client, input) {
  const quiz = await haikuParsed(client, QuizSchema, QUIZ_SYSTEM, quizPrompt(input));
  if (quiz.title.length > MAX_TITLE_LENGTH) quiz.title = quiz.title.slice(0, MAX_TITLE_LENGTH - 1) + "…";
  const kinds = quiz.questions.map((item) => item.kind);
  const expected = input.explain ? EXPLAIN_QUIZ_KINDS : QUIZ_KINDS;
  if (kinds.join() !== expected.join()) throw new Error(`Quiz needs ${expected.join(", ")} questions, got ${kinds.join(", ")}`);
  for (const [index, item] of quiz.questions.entries()) {
    const n = index + 1;
    if (item.kind === "choice") {
      item.answer = item.answer.trim().toUpperCase();
      if (item.choices?.length !== 4 || !/^[A-D]$/.test(item.answer)) throw new Error(`Question ${n} needs 4 choices and a letter answer`);
    } else if (item.kind === "explain") {
      if (!item.rubric?.trim() || !item.modelAnswer?.trim()) throw new Error(`Question ${n} needs a rubric and a model answer`);
    } else if (!item.prompt.includes("____") || !item.answer.trim()) {
      throw new Error(`Question ${n} needs a ____ gap and an expected answer`);
    }
  }
  for (const item of quiz.questions) if (item.kind === "choice") shuffleChoices(item);
  return { type: "quiz", ...quiz };
}

export async function checkBlank(client, input) {
  const { correct } = await haikuParsed(client, BlankSchema, BLANK_SYSTEM, blankPrompt(input));
  return correct;
}

export function gradeTheory(client, input) {
  return haikuParsed(client, GradeSchema, GRADE_SYSTEM, gradePrompt(input));
}

export async function explainWhy(client, input) {
  const { text } = await haikuParsed(client, WhySchema, WHY_SYSTEM, whyPrompt(input));
  return text;
}

export async function writeRecap(client, { lessons }) {
  const recap = await haikuParsed(client, RecapSchema, RECAP_SYSTEM, recapPrompt({ lessons }));
  if (recap.questions.length !== RECAP_SIZE) throw new Error(`Recap needs ${RECAP_SIZE} questions, got ${recap.questions.length}`);
  const trackOf = new Map(lessons.map((l) => [l.day, l.track]));
  for (const [index, item] of recap.questions.entries()) {
    item.answer = item.answer.trim().toUpperCase();
    if (item.choices.length !== 4 || !/^[A-D]$/.test(item.answer)) throw new Error(`Recap question ${index + 1} needs 4 choices and a letter answer`);
    if (!trackOf.has(item.fromDay)) throw new Error(`Recap question ${index + 1} uses day ${item.fromDay}, not a lesson of the week`);
    item.track = trackOf.get(item.fromDay);
    shuffleChoices(item);
  }
  return { type: "quiz", ...recap };
}
