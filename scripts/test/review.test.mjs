import { test } from "node:test";
import assert from "node:assert/strict";
import { pickDue, updateReview } from "../lib/review.mjs";

const q = { kind: "choice", prompt: "p", choices: ["a", "b", "c", "d"], answer: "A", accepted: [], explanation: "e" };
const item = (id, stage, dueDate) => ({ id, fromDay: 2, track: "kafka", question: q, dueDate, stage });
const done = (missed) => ({ status: missed ? "skipped" : "correct", given: missed ? null : "A", missed });

test("updateReview adds a missed new question due in 3 days", () => {
  const out = updateReview([], { day: 7, date: "2026-12-14", track: "kafka", questions: [q], results: [done(true)] });
  assert.deepEqual(out, [{ id: "d7q1", fromDay: 7, track: "kafka", question: q, dueDate: "2026-12-17", stage: 1 }]);
});

test("updateReview ignores new questions answered right the first time", () => {
  assert.deepEqual(updateReview([], { day: 7, date: "2026-12-14", track: "kafka", questions: [q], results: [done(false)] }), []);
});

test("updateReview moves stage 1 to stage 2 in 10 days, removes stage 2, resets a miss", () => {
  const review = [item("d2q1", 1, "2026-12-14"), item("d2q2", 2, "2026-12-14"), item("d2q3", 2, "2026-12-14")];
  const questions = review.map((r) => ({ ...q, reviewId: r.id, fromDay: 2, track: "kafka" }));
  const out = updateReview(review, { day: 9, date: "2026-12-14", track: "spring-boot", questions, results: [done(false), done(false), done(true)] });
  assert.deepEqual(out, [item("d2q1", 2, "2026-12-24"), item("d2q3", 1, "2026-12-17")]);
});

test("updateReview keeps items that were not asked", () => {
  const other = item("d1q1", 1, "2026-12-30");
  assert.deepEqual(updateReview([other], { day: 9, date: "2026-12-14", track: "kafka", questions: [], results: [] }), [other]);
});

test("pickDue returns at most 2 due items, oldest first", () => {
  const review = [item("a", 1, "2026-12-13"), item("b", 1, "2026-12-11"), item("c", 1, "2026-12-12"), item("d", 1, "2026-12-20")];
  assert.deepEqual(pickDue(review, "2026-12-14", new Set()).map((r) => r.id), ["b", "c"]);
});

test("pickDue skips ids in open Issues", () => {
  assert.deepEqual(pickDue([item("d3q1", 1, "2026-12-01")], "2026-12-14", new Set(["d3q1"])), []);
});
