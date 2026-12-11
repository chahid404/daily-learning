import { execFile } from "node:child_process";
import { javaPackage } from "./repoFiles.mjs";

const TIMEOUT_SECONDS = 180;
const MAX_OUTPUT_LINES = 40;

export function runTests(day, className, { exec = execFile, cwd = process.cwd() } = {}) {
  const args = ["-q", "-B", "test", `-Dtest=${javaPackage(day)}.**`];
  return new Promise((resolve) => {
    exec("mvn", args, { cwd, timeout: TIMEOUT_SECONDS * 1000, maxBuffer: 10_000_000 }, (error, stdout, stderr) => {
      if (error?.killed) {
        resolve({ passed: false, output: `Maven timed out after ${TIMEOUT_SECONDS} s` });
        return;
      }
      const output = `${stdout}${stderr}`.split("\n").slice(0, MAX_OUTPUT_LINES).join("\n");
      resolve({ passed: !error, output });
    });
  });
}
