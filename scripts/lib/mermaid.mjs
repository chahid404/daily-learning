import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const run = promisify(execFile);
const PUPPETEER_CONFIG = join(dirname(fileURLToPath(import.meta.url)), "..", "puppeteer.json");
const DIAGRAM_ERROR = /parse error|syntax error|lexical error|no diagram type detected/i;

export function mermaidBlocks(md) {
  return [...md.matchAll(/```mermaid\n([\s\S]*?)```/g)].map((match) => match[1]);
}

export async function checkWithMmdc(source) {
  const dir = await mkdtemp(join(tmpdir(), "mermaid-"));
  try {
    const input = join(dir, "diagram.mmd");
    await writeFile(input, source);
    await run("mmdc", ["-p", PUPPETEER_CONFIG, "-i", input, "-o", join(dir, "diagram.svg")], { timeout: 60000 });
    return null;
  } catch (error) {
    const output = error.stderr || "";
    if (DIAGRAM_ERROR.test(output)) return output.trim().split("\n").slice(0, 20).join("\n");
    throw new Error(`mmdc failed: ${output.trim() || error.message}`, { cause: error });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

async function collectErrors(md, check) {
  const results = await Promise.all(mermaidBlocks(md).map(check));
  return results.filter(Boolean);
}

export async function ensureDiagrams(md, { check, askFix, askAscii }) {
  const errors = await collectErrors(md, check);
  if (!errors.length) return md;

  const fixed = await askFix(md, errors);
  if (!(await collectErrors(fixed, check)).length) return fixed;

  const ascii = await askAscii(fixed);
  if (mermaidBlocks(ascii).length) throw new Error("Lesson still contains Mermaid blocks after the ASCII fallback");
  return ascii;
}
