import { test } from "node:test";
import assert from "node:assert/strict";
import { parseAnswer, sourceFile } from "../lib/answer.mjs";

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
  assert.deepEqual(parseAnswer("just words", "code"), { kind: "invalid", reason: "No java code block found" });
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
