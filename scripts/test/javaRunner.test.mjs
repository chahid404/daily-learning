import { test } from "node:test";
import assert from "node:assert/strict";
import { runTests } from "../lib/javaRunner.mjs";

test("timeout reports failure with a clear message", async () => {
  const exec = (_cmd, _args, _opts, callback) => callback({ killed: true }, "", "");
  const result = await runTests(7, "LruCache", { exec });
  assert.equal(result.passed, false);
  assert.match(result.output, /timed out after 180 s/);
});

test("exit 0 passes", async () => {
  const exec = (_cmd, _args, _opts, callback) => callback(null, "ok", "");
  assert.deepEqual(await runTests(7, "LruCache", { exec }), { passed: true, output: "ok" });
});

test("failure keeps the first 40 lines of output", async () => {
  const stdout = Array.from({ length: 60 }, (_, i) => `line ${i}`).join("\n");
  const exec = (_cmd, _args, _opts, callback) => callback({ code: 1 }, stdout, "err");
  const result = await runTests(7, "LruCache", { exec });
  assert.equal(result.passed, false);
  assert.equal(result.output.split("\n").length, 40);
});

test("runs mvn without a shell for the day's package", async () => {
  let seen;
  const exec = (cmd, args, opts, callback) => ((seen = { cmd, args, opts }), callback(null, "", ""));
  await runTests(7, "LruCache", { exec, cwd: "/repo" });
  assert.equal(seen.cmd, "mvn");
  assert.deepEqual(seen.args, ["-q", "-B", "test", "-Dtest=daily.day007.**"]);
  assert.equal(seen.opts.cwd, "/repo");
  assert.equal(seen.opts.timeout, 180_000);
  assert.equal(seen.opts.shell, undefined);
});
