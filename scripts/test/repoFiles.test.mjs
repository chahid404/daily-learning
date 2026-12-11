import { test } from "node:test";
import assert from "node:assert/strict";
import {
  pad3, lessonPath, pendingDir, answerPath, javaPackage, computeStreak, renderStats, replaceStats,
} from "../lib/repoFiles.mjs";

const entry = (date, overrides = {}) => ({
  day: 1, date, track: "kafka", subtopic: "x", round: 1, type: "code",
  status: "passed", passedOn: date, ...overrides,
});

test("path helpers", () => {
  assert.equal(pad3(42), "042");
  assert.equal(
    lessonPath("kafka", 42, "Delivery semantics & idempotent producer"),
    "lessons/kafka/day-042-delivery-semantics-idempotent-producer.md",
  );
  assert.equal(lessonPath("kafka", 1, "a".repeat(80)), `lessons/kafka/day-001-${"a".repeat(50)}.md`);
  assert.equal(pendingDir(7), ".daily/pending/day-007");
  assert.equal(answerPath("2026-12-14", 3, "spring-boot"), "answers/2026/12/day-003-spring-boot.md");
  assert.equal(javaPackage(3), "daily.day003");
});

test("streak counts consecutive same-day passes", () => {
  const history = [entry("2026-12-12"), entry("2026-12-13"), entry("2026-12-14")];
  assert.equal(computeStreak(history, "2026-12-14"), 3);
  assert.equal(computeStreak(history, "2026-12-15"), 3);
});

test("streak stops at a gap", () => {
  const history = [entry("2026-12-12"), entry("2026-12-14")];
  assert.equal(computeStreak(history, "2026-12-14"), 1);
});

test("late pass and open days do not count", () => {
  const history = [
    entry("2026-12-13", { passedOn: "2026-12-14" }),
    entry("2026-12-14"),
    entry("2026-12-15", { status: "open", passedOn: null }),
  ];
  assert.equal(computeStreak(history, "2026-12-15"), 1);
  assert.equal(computeStreak([], "2026-12-15"), 0);
});

test("streak crosses month boundary", () => {
  const history = [entry("2026-11-30"), entry("2026-12-01")];
  assert.equal(computeStreak(history, "2026-12-01"), 2);
});

test("renderStats shows streak, passed days and per-track counts", () => {
  const history = [entry("2026-12-13"), entry("2026-12-14", { track: "spring-boot" }), entry("2026-12-15", { status: "skipped", passedOn: null })];
  const stats = renderStats(history, "2026-12-14");
  assert.match(stats, /Streak: 2/);
  assert.match(stats, /Days passed: 2/);
  assert.match(stats, /kafka: 1/);
  assert.match(stats, /spring-boot: 1/);
});

test("replaceStats keeps text outside the markers", () => {
  const readme = "# Title\n<!-- stats:start -->\nold\n<!-- stats:end -->\nfooter\n";
  assert.equal(
    replaceStats(readme, "new"),
    "# Title\n<!-- stats:start -->\nnew\n<!-- stats:end -->\nfooter\n",
  );
});
