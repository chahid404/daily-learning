import { test } from "node:test";
import assert from "node:assert/strict";
import { issueBody, issueTitle, parseDayFromTitle } from "../lib/issue.mjs";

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

test("quiz body lists lettered choices, blanks and the answer format", () => {
  const choice = { kind: "choice", prompt: "Pick", choices: ["w", "x", "y", "z"] };
  const blank = { kind: "blank", prompt: "a ____ b", choices: null };
  const body = issueBody({ lessonUrl: "u", summary: "s", type: "quiz", questions: [choice, choice, choice, blank, blank] });
  assert.ok(body.includes("- **C.** y"));
  assert.ok(body.includes("### 5. Fill in the blank"));
  assert.ok(body.includes("1 B\n2 B\n3 B\n4 your answer\n5 your answer"));
  assert.ok(body.includes("4 of 5"));
});
