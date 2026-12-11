import { test } from "node:test";
import assert from "node:assert/strict";
import { blankMatches, choiceLetter, parseAnswer, sourceFile } from "../lib/answer.mjs";

test("/skip on the first line skips", () => {
  assert.deepEqual(parseAnswer("/skip\nbroken test", "code"), { kind: "skip" });
});

test("code answer keeps only the java block", () => {
  const body = "Here is my try:\n```java\nint get(int k) { return 0; }\n```\nThanks";
  assert.deepEqual(parseAnswer(body, "code"), { kind: "code", code: "int get(int k) { return 0; }" });
});

test("code answer accepts ```Java and CRLF", () => {
  const body = "text\r\n```Java\r\nint a() {\r\n  return 1;\r\n}\r\n```\r\n";
  assert.deepEqual(parseAnswer(body, "code"), { kind: "code", code: "int a() {\n  return 1;\n}" });
});

test("code answer without a block is invalid", () => {
  assert.equal(parseAnswer("just words", "code").kind, "invalid");
});

test("short theory answer is invalid", () => {
  assert.equal(parseAnswer("ok", "theory").kind, "invalid");
});

test("theory answer is trimmed", () => {
  const text = "A".repeat(40);
  assert.deepEqual(parseAnswer(`  ${text}\n`, "theory"), { kind: "theory", text });
});

test("sourceFile builds path, package and class", () => {
  const { path, content } = sourceFile({ day: 7, className: "LruCache", code: "int get(int k){return 0;}" });
  assert.equal(path, "src/main/java/daily/day007/LruCache.java");
  assert.ok(content.startsWith("package daily.day007;"));
  assert.match(content, /import java\.util\.\*;/);
  assert.match(content, /import java\.util\.stream\.\*;/);
  assert.match(content, /public class LruCache \{\nint get\(int k\)\{return 0;\}\n\}/);
});

test("code answer accepts a fence without a language and code on the fence line", () => {
  assert.deepEqual(parseAnswer("/answer\n\n``` int a() { return 1; }\n```", "code"), { kind: "code", code: "int a() { return 1; }" });
  assert.deepEqual(parseAnswer("/answer\n```\n\n\nint a() { return 1; }\n```", "code"), { kind: "code", code: "int a() { return 1; }" });
});

test("code answer without a fence uses the comment text", () => {
  assert.deepEqual(parseAnswer("`int a() { return 1; }", "code"), { kind: "code", code: "int a() { return 1; }" });
});

test("sourceFile keeps a full class and its imports", () => {
  const code = "package x.y;\nimport java.net.URLEncoder;\n\npublic final class QueryBuilder {\n}";
  const { content } = sourceFile({ day: 1, className: "QueryBuilder", code });
  assert.equal(content, "package daily.day001;\n\nimport java.net.URLEncoder;\n\npublic final class QueryBuilder {\n}\n");
});

test("quiz answers accept numbered lines in many styles", () => {
  const body = "/answer\n1 b\n2. A\n3) `C`\nq4: new TreeMap<>(params)\n5 - @Transactional\n";
  assert.deepEqual(parseAnswer(body, "quiz"), { kind: "quiz", answers: ["b", "A", "C", "new TreeMap<>(params)", "@Transactional"] });
});

test("quiz answers report missing numbers", () => {
  assert.match(parseAnswer("1 A\n2 B\n4 x", "quiz").reason, /Missing answers for: 3, 5/);
});

test("choiceLetter and blankMatches are forgiving", () => {
  assert.equal(choiceLetter("b) because"), "B");
  assert.equal(choiceLetter("maybe"), null);
  const item = { answer: "new TreeMap<>(params)", accepted: [] };
  assert.ok(blankMatches("new TreeMap<>( params );", item));
  assert.ok(!blankMatches("new HashMap<>(params)", item));
});
