import { test } from "node:test";
import assert from "node:assert/strict";
import { issueBody, issueTitle, parseDayFromTitle, quizQuestion } from "../lib/issue.mjs";

test("issueTitle pads the day and title-cases the track", () => {
  assert.equal(issueTitle(42, "system-design", "Rate limiter"), "Day 042 · System Design · Rate limiter");
});

test("parseDayFromTitle reads the day number or returns null", () => {
  assert.equal(parseDayFromTitle("Day 042 · Kafka · x"), 42);
  assert.equal(parseDayFromTitle("hello"), null);
});

test("code question body has lesson link first, then signature and /skip", () => {
  const body = issueBody({
    lessonUrl: "https://example.test/lesson.md",
    summary: "SUMMARY",
    question: "QUESTION",
    type: "code",
    methodSignature: "int add(int a, int b)",
  });
  assert.ok(body.indexOf("https://example.test/lesson.md") < body.indexOf("QUESTION"));
  assert.ok(body.indexOf("SUMMARY") < body.indexOf("QUESTION"));
  assert.ok(body.includes("int add(int a, int b)"));
  assert.ok(body.includes("``` code block"));
  assert.ok(body.includes("or the full class with your own imports"));
  assert.ok(body.includes("/skip"));
});

test("theory question body asks for 5-8 sentences", () => {
  const body = issueBody({ lessonUrl: "u", summary: "s", question: "q", type: "theory", methodSignature: null });
  assert.ok(body.includes("5–8 sentences"));
  assert.ok(body.includes("/skip"));
});

test("quiz body shows only question 1 with lettered choices and how it works", () => {
  const choice = { kind: "choice", prompt: "Pick", choices: ["w", "x", "y", "z"] };
  const blank = { kind: "blank", prompt: "a ____ b", choices: null };
  const body = issueBody({ lessonUrl: "u", summary: "s", type: "quiz", questions: [choice, choice, blank] });
  assert.ok(body.includes("### Question 1 of 3 · Easy"));
  assert.ok(body.includes("- **C.** y"));
  assert.ok(!body.includes("Question 2"));
  assert.ok(body.includes("`skip`"));
});

test("quizQuestion asks for the missing text on a blank", () => {
  const q = quizQuestion([{ kind: "blank", prompt: "a ____ b", choices: null }], 0);
  assert.ok(q.includes("Reply with the missing text."));
  assert.ok(!q.includes("Easy"));
});

test("review question shows Review · from day 004", () => {
  const choice = { kind: "choice", prompt: "Pick", choices: ["w", "x", "y", "z"] };
  const questions = [choice, choice, choice, { ...choice, reviewId: "d4q2", fromDay: 4 }];
  assert.ok(quizQuestion(questions, 3).includes("### Question 4 of 4 · Review · from day 004"));
  assert.ok(quizQuestion(questions, 1).includes("### Question 2 of 4 · Medium"));
});

test("explain question asks for 2–3 sentences", () => {
  const q = quizQuestion([{ kind: "explain", prompt: "Explain X", choices: null }], 0);
  assert.ok(q.includes("Reply in 2–3 sentences."));
});
