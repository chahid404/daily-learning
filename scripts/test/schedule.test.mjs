import { test } from "node:test";
import assert from "node:assert/strict";
import { trackFor, tunisDate, nextSubtopic, nextDayNumber } from "../lib/schedule.mjs";

test("trackFor maps weekday to track", () => {
  assert.equal(trackFor("2026-12-14"), "spring-boot");
  assert.equal(trackFor("2026-12-13"), "kafka");
});

test("tunisDate uses Africa/Tunis", () => {
  assert.equal(tunisDate(new Date("2026-12-14T23:30:00Z")), "2026-12-15");
});

const entry = (subtopic, status, round = 1) => ({ track: "kafka", subtopic, status, round });

test("nextSubtopic starts at first subtopic", () => {
  assert.deepEqual(nextSubtopic({ kafka: ["a", "b"] }, [], "kafka"), { subtopic: "a", round: 1 });
});

test("nextSubtopic starts a new round when all are passed or skipped", () => {
  const history = [entry("a", "passed"), entry("b", "skipped")];
  assert.deepEqual(nextSubtopic({ kafka: ["a", "b"] }, history, "kafka"), { subtopic: "a", round: 2 });
});

test("open entries are not used", () => {
  const history = [entry("a", "open")];
  assert.deepEqual(nextSubtopic({ kafka: ["a", "b"] }, history, "kafka"), { subtopic: "a", round: 1 });
});

test("nextSubtopic moves on after a passed one", () => {
  const history = [entry("a", "passed")];
  assert.deepEqual(nextSubtopic({ kafka: ["a", "b"] }, history, "kafka"), { subtopic: "b", round: 1 });
});

test("nextDayNumber", () => {
  assert.equal(nextDayNumber([]), 1);
  assert.equal(nextDayNumber([{ day: 41 }, { day: 7 }]), 42);
});
