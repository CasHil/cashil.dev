import { spawn } from "node:child_process";
import { once } from "node:events";

const PARTS: Record<string, string[]> = {
  "fixed versions": ["node .github/actions/pinned/check.ts"],
  "new comments": ["node .github/actions/no-new-comments/check.ts"],
  lint: ["node scripts/lint-ratchet.ts"],
  dependencies: ["node scripts/dependency-check.ts", "pnpm run lint:deps"],
  copy: ["node scripts/lint-copy.ts", "node scripts/lint-prose.ts"],
  tests: ["pnpm exec vitest run"],
  "script tests": ["pnpm run test:scripts"],
  "built pages": ["pnpm run build", "node scripts/page-check.ts"],
};

interface Outcome {
  name: string;
  passed: boolean;
}

async function run(command: string): Promise<{ passed: boolean; said: string }> {
  const child = spawn(command, { shell: true, stdio: ["ignore", "pipe", "pipe"] });
  const said: Buffer[] = [];
  for (const stream of [child.stdout, child.stderr]) stream.on("data", (chunk: Buffer) => said.push(chunk));
  await once(child, "close");
  return { passed: child.exitCode === 0, said: Buffer.concat(said).toString() };
}

async function runPart(name: string, commands: string[]): Promise<Outcome> {
  const start = Date.now();
  const said: string[] = [];
  let passed = true;
  for (const command of commands) {
    const result = await run(command);
    said.push(result.said);
    passed = result.passed;
    if (!passed) break;
  }
  console.log(`\n${passed ? "✓" : "✗"} ${name} (${((Date.now() - start) / 1000).toFixed(1)} s)\n${said.join("").trimEnd()}`);
  return { name, passed };
}

const outcomes = await Promise.all(Object.entries(PARTS).map(([name, commands]) => runPart(name, commands)));
const failed = outcomes.filter(({ passed }) => !passed).map(({ name }) => name);
if (failed.length) {
  console.error(`\nFailed: ${failed.join(", ")}. The output of each part is above.`);
  process.exit(1);
}
console.log(`\nAll ${outcomes.length} parts passed.`);
