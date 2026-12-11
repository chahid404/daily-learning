import { test } from "node:test";
import assert from "node:assert/strict";
import { chmod, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkWithMmdc, embedDiagrams, ensureDiagrams, mermaidBlocks } from "../lib/mermaid.mjs";

const lesson = "# L\n```mermaid\ngraph TD\nA-->B\n```\n```java\nint x;\n```\n";

function spies({ checks, fixed = "FIXED", ascii = "```text\nA->B\n```" }) {
  const calls = { fix: 0, ascii: 0 };
  return {
    calls,
    check: async () => checks.shift() ?? null,
    askFix: async () => (calls.fix++, fixed),
    askAscii: async () => (calls.ascii++, ascii),
  };
}

test("mermaidBlocks returns only mermaid bodies", () => {
  assert.deepEqual(mermaidBlocks(lesson), ["graph TD\nA-->B\n"]);
});

test("all blocks pass: returns the lesson and never asks for a fix", async () => {
  const deps = spies({ checks: [null] });
  assert.equal(await ensureDiagrams(lesson, deps), lesson);
  assert.deepEqual(deps.calls, { fix: 0, ascii: 0 });
});

test("fails then passes after one fix: no ASCII fallback", async () => {
  const deps = spies({ checks: ["bad"], fixed: lesson });
  assert.equal(await ensureDiagrams(lesson, deps), lesson);
  assert.deepEqual(deps.calls, { fix: 1, ascii: 0 });
});

test("fails after the fix: falls back to ASCII with no Mermaid left", async () => {
  const deps = spies({ checks: ["bad", "bad"], fixed: lesson });
  const result = await ensureDiagrams(lesson, deps);
  assert.deepEqual(deps.calls, { fix: 1, ascii: 1 });
  assert.doesNotMatch(result, /```mermaid/);
});

test("throws when the ASCII rewrite still has Mermaid", async () => {
  const deps = spies({ checks: ["bad", "bad"], fixed: lesson, ascii: lesson });
  await assert.rejects(ensureDiagrams(lesson, deps), /Mermaid/);
});

async function withPath(fakeMmdcScript, body) {
  const dir = await mkdtemp(join(tmpdir(), "fake-mmdc-"));
  if (fakeMmdcScript) {
    await writeFile(join(dir, "mmdc"), `#!/bin/sh\n${fakeMmdcScript}\n`);
    await chmod(join(dir, "mmdc"), 0o755);
  }
  const originalPath = process.env.PATH;
  process.env.PATH = dir;
  try {
    return await body();
  } finally {
    process.env.PATH = originalPath;
  }
}

test("checkWithMmdc returns null when mmdc succeeds", async () => {
  assert.equal(await withPath("exit 0", () => checkWithMmdc("graph TD")), null);
});

test("checkWithMmdc returns the text of a parse error", async () => {
  const result = await withPath("echo 'Parse error on line 2' >&2; exit 1", () => checkWithMmdc("bad"));
  assert.match(result, /Parse error on line 2/);
});

test("checkWithMmdc throws on a browser launch failure", async () => {
  await assert.rejects(
    withPath("echo 'Failed to launch the browser process' >&2; exit 1", () => checkWithMmdc("graph TD")),
    /Failed to launch the browser process/,
  );
});

test("checkWithMmdc throws when mmdc is not on PATH", async () => {
  await assert.rejects(withPath(null, () => checkWithMmdc("graph TD")), /mmdc failed/);
});

test("embedDiagrams renders each block to a PNG and keeps the source in details", async () => {
  const rendered = [];
  const md = "# L\n\n```mermaid\ngraph TD; A-->B\n```\n\ntext\n\n```mermaid\nclassDiagram\n```\nend\n";
  const result = await embedDiagrams(md, { imagePrefix: "/r/lessons/kafka/img/day-001-x", render: async (src, file) => rendered.push([src, file]) });
  assert.deepEqual(rendered, [["graph TD; A-->B\n", "/r/lessons/kafka/img/day-001-x-1.png"], ["classDiagram\n", "/r/lessons/kafka/img/day-001-x-2.png"]]);
  assert.deepEqual(result.images, ["/r/lessons/kafka/img/day-001-x-1.png", "/r/lessons/kafka/img/day-001-x-2.png"]);
  assert.ok(result.md.startsWith("# L\n\n![Diagram 1](img/day-001-x-1.png)\n\n<details>\n<summary>Diagram source</summary>\n\n```mermaid\ngraph TD; A-->B\n```\n\n</details>\n\ntext"));
  assert.ok(result.md.includes("![Diagram 2](img/day-001-x-2.png)"));
  assert.ok(result.md.endsWith("</details>\nend\n"));
});

test("embedDiagrams leaves a lesson without Mermaid unchanged", async () => {
  assert.deepEqual(await embedDiagrams("# A\n```text\nx\n```\n", { imagePrefix: "p", render: async () => assert.fail() }), { md: "# A\n```text\nx\n```\n", images: [] });
});
