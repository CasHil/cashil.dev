import { spawnSync } from "node:child_process";

const HELP = {
  files: "WHY: a file nothing imports is dead weight that agents still read and copy from. FIX: delete it, or add it to `entry` in knip.json when a tool runs it directly (a hook, a codemod).",
  dependencies: "WHY: an unused package still gets installed, audited and updated. FIX: `pnpm remove` it.",
  devDependencies: "WHY: an unused package still gets installed, audited and updated. FIX: `pnpm remove` it.",
  unlisted: "WHY: a package used but not in package.json works by luck and breaks on a clean install. FIX: `pnpm add` it.",
  binaries: "WHY: a command the scripts call but nothing installs fails on a fresh machine. FIX: add its package, or list a system tool in `ignoreBinaries` in knip.json and in the Commands section of AGENTS.md.",
  unresolved: "WHY: an import that resolves to nothing fails at run time. FIX: correct the path.",
  exports: "WHY: an export nothing imports hides dead code from every other check. FIX: drop the `export`, or the code if nothing uses it.",
  types: "WHY: an exported type nothing imports hides dead code from every other check. FIX: drop the `export`, or the type if nothing uses it.",
};
const DEFAULT_HELP = "FIX: run `pnpm exec knip` for details.";

function namesOf(value) {
  return Array.isArray(value) ? value : Object.values(value ?? {}).flat();
}

export function unusedCode() {
  const run = spawnSync("pnpm", ["exec", "knip", "--reporter", "json", "--no-exit-code"], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  if (!run.stdout) {
    console.error(run.stderr || "knip printed nothing");
    process.exit(2);
  }
  return JSON.parse(run.stdout).issues.flatMap((issue) =>
    Object.entries(issue)
      .filter(([kind]) => kind !== "file")
      .flatMap(([kind, value]) =>
        namesOf(value).map(({ name, line }) => ({
          filename: issue.file,
          code: `knip(${kind})`,
          message: `unused or unlisted ${kind}: ${name}`,
          help: HELP[kind] ?? DEFAULT_HELP,
          labels: [{ span: { line: line ?? 1 } }],
        })),
      ),
  );
}
