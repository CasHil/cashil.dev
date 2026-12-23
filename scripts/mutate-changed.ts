import { execFileSync, spawnSync } from "node:child_process";

const SOURCE = /^(src|functions)\/.*\.(ts|tsx)$/;
const NOT_SOURCE = /\.(test|d)\.tsx?$|^src\/setupTests\.ts$/;
const base = process.argv[2] ?? "origin/main";

function literalGlob(path: string): string {
  return path.replaceAll("[", "[[]");
}

export function changedRanges(diff: string): string[] {
  const ranges: string[] = [];
  let file: string | null = null;
  for (const line of diff.split("\n")) {
    if (line.startsWith("+++ ")) file = line.slice(6);
    const hunk = /^@@ -\S+ \+(\d+)(?:,(\d+))? @@/.exec(line);
    if (!hunk || !file || !SOURCE.test(file) || NOT_SOURCE.test(file)) continue;
    const start = Number(hunk[1]);
    const count = Number(hunk[2] ?? 1);
    if (count > 0) ranges.push(`${literalGlob(file)}:${start}-${start + count - 1}`);
  }
  return ranges;
}

function main(): number {
  const diff = execFileSync("git", ["diff", "--unified=0", "--no-color", `${base}...HEAD`, "--", "src", "functions"], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  const ranges = changedRanges(diff);
  if (!ranges.length) {
    console.log(`Mutation testing: no changed source lines since ${base}, nothing to mutate.`);
    return 0;
  }
  console.log(`Mutation testing ${ranges.length} changed range(s) since ${base}:\n  ${ranges.join("\n  ")}\n`);
  const run = spawnSync("pnpm", ["exec", "stryker", "run", "--mutate", ranges.join(",")], { stdio: "inherit" });
  if (run.status !== 0) {
    console.error(
      "\nMutation testing failed: the tests still pass when the changed code is broken in the ways listed above (Survived). WHY: a test that can't fail proves nothing. FIX: add or sharpen a test so each surviving mutant makes it fail; never weaken the code or the threshold to pass.",
    );
  }
  return run.status ?? 1;
}

if (import.meta.url === `file://${process.argv[1]}`) process.exit(main());
