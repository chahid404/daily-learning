import { test } from "node:test";
import assert from "node:assert/strict";
import { isoWeek, weekEntries, weekStats } from "../lib/recap.mjs";

const entry = (day, date, track, status, misses) => ({ day, date, track, subtopic: "s", round: 1, type: "quiz", status, misses });

test("weekEntries keeps the 6 days before today", () => {
  const history = [entry(1, "2026-12-13", "kafka"), entry(2, "2026-12-14", "spring-boot"), entry(3, "2026-12-19", "microservices"), entry(4, "2026-12-20", "kafka")];
  assert.deepEqual(weekEntries(history, "2026-12-20").map((e) => e.day), [2, 3]);
});

test("weekStats counts passed, skipped, misses and the weakest track", () => {
  const entries = [entry(1, "d", "a", "passed", 1), entry(2, "d", "b", "skipped", 2), entry(3, "d", "a", "passed", 1), entry(4, "d", "c", "open")];
  assert.deepEqual(weekStats(entries), { passed: 2, skipped: 1, misses: 4, weakestTrack: "a" });
  assert.equal(weekStats([entry(1, "d", "a", "passed", 0)]).weakestTrack, null);
});

test("isoWeek gives the ISO week number", () => {
  assert.equal(isoWeek("2026-12-20"), 51);
  assert.equal(isoWeek("2027-01-01"), 53);
});
