import { spawn, spawnSync } from "node:child_process";
import { readFileSync, writeFileSync, existsSync, globSync } from "node:fs";
import { text } from "node:stream/consumers";
import { z } from "zod";
import { crapFindings } from "./crap.ts";
import { oxlintReport, type Finding } from "./findings.ts";
import { unusedCode } from "./knip.ts";

const BASELINE = "lint/baseline.json";
const jscpdFile = z.object({ name: z.string(), start: z.number() });
const jscpdReport = z.object({
  duplicates: z.array(z.object({ firstFile: jscpdFile, secondFile: jscpdFile, lines: z.number() })),
});
const update = process.argv.includes("--update");

const types = strictTypes();

const run = spawnSync("pnpm", ["exec", "oxlint", "--type-aware", "-f", "json", "."], {
  encoding: "utf8",
  maxBuffer: 64 * 1024 * 1024,
});
if (!run.stdout) {
  console.error(run.stderr || "oxlint printed nothing");
  process.exit(2);
}
const { diagnostics } = oxlintReport.parse(JSON.parse(run.stdout));
diagnostics.push(...duplicates(), ...(await types), ...crapFindings(), ...unusedCode(), ...javaScriptFiles());

function typeProjects(): string[] {
  const folders = globSync("**/tsconfig.json", { exclude: (path) => path.includes("node_modules") }).filter(
    (path) => path !== "tsconfig.json",
  );
  return ["tsconfig.strict.json", ...folders.toSorted()];
}

async function strictTypes(): Promise<Finding[]> {
  const help =
    "WHY: tsconfig.strict.json turns on the checks that catch undefined values, missing returns and loose optional props before a visitor does. FIX: handle the undefined case (an early return, a default, a guard), never a cast or `!`.";
  const reports = await Promise.all(
    typeProjects().map((project) => text(spawn("pnpm", ["exec", "tsc", "-p", project, "--pretty", "false"], { stdio: ["ignore", "pipe", "inherit"] }).stdout)),
  );
  return reports.flatMap((report) =>
    [...report.matchAll(/^(.+?)\((\d+),\d+\): error (TS\d+): (.*)$/gm)].map(([, filename = "", line, code = "", message = ""]) => ({
      filename,
      code: `tsc(${code})`,
      message,
      help,
      labels: [{ span: { line: Number(line) } }],
    })),
  );
}

function javaScriptFiles(): Finding[] {
  const files = spawnSync("git", ["ls-files", "*.js", "*.mjs", "*.cjs", "*.jsx"], { encoding: "utf8" }).stdout;
  const help =
    "WHY: the tooling is TypeScript, so the strict checks and the no-cast rules see every file. FIX: rename it to .ts (Node 26 runs .ts directly; erasable syntax only, `import type` for types, `.ts` in import paths) and type it.";
  return files
    .split("\n")
    .filter(Boolean)
    .map((filename) => ({ filename, code: "typescript(js-file)", message: "a JavaScript file", help, labels: [{ span: { line: 1 } }] }));
}

function duplicates(): Finding[] {
  const report = "node_modules/.cache/jscpd/jscpd-report.json";
  const scan = spawnSync("pnpm", ["exec", "jscpd", "."], { encoding: "utf8" });
  if (scan.status !== 0 || !existsSync(report)) {
    console.error(scan.stderr || "jscpd wrote no report");
    process.exit(2);
  }
  const help =
    "WHY: a copy drifts from its original, and the next fix lands in only one of them. FIX: extract the shared part into one function, component or test helper and call it from both places.";
  return jscpdReport.parse(JSON.parse(readFileSync(report, "utf8"))).duplicates.flatMap(({ firstFile, secondFile, lines }) =>
    [
      [firstFile, secondFile],
      [secondFile, firstFile],
    ].map(([here = firstFile, there = secondFile]) => ({
      filename: here.name,
      code: "jscpd(duplicate)",
      message: `${lines} lines duplicated in ${there.name}:${there.start}`,
      help,
      labels: [{ span: { line: here.start } }],
    })),
  );
}

const counts: Record<string, number> = {};
for (const d of diagnostics) {
  const key = `${d.filename} ${d.code}`;
  counts[key] = (counts[key] ?? 0) + 1;
}
const sorted = Object.fromEntries(Object.entries(counts).toSorted(([a], [b]) => a.localeCompare(b)));

if (update) {
  writeFileSync(BASELINE, `${JSON.stringify(sorted, null, 2)}\n`);
  console.log(`Wrote ${BASELINE}: ${diagnostics.length} known findings in ${Object.keys(sorted).length} file/rule pairs.`);
  process.exit(0);
}

const baseline = existsSync(BASELINE) ? z.record(z.string(), z.number()).parse(JSON.parse(readFileSync(BASELINE, "utf8"))) : {};
const grew: { key: string; was: number; now: number }[] = [];
const shrank: { key: string; was: number; now: number }[] = [];
for (const key of new Set([...Object.keys(baseline), ...Object.keys(sorted)])) {
  const was = baseline[key] ?? 0;
  const now = sorted[key] ?? 0;
  if (now > was) grew.push({ key, was, now });
  if (now < was) shrank.push({ key, was, now });
}

if (grew.length) {
  console.error("Lint ratchet: this change adds findings. Fix them; never raise the baseline to make them pass.\n");
  for (const { key, was, now } of grew) {
    const [file, code] = key.split(" ");
    console.error(`${file}  ${code}  ${was} -> ${now}`);
    for (const d of diagnostics.filter((x) => x.filename === file && x.code === code)) {
      console.error(`  line ${d.labels?.[0]?.span.line ?? "?"}: ${d.message}${d.help ? `\n    ${d.help}` : ""}`);
    }
  }
  process.exit(1);
}

if (shrank.length) {
  console.error("Lint ratchet: findings went down. Lock that in with `pnpm run lint:ratchet -- --update` and commit lint/baseline.json.\n");
  for (const { key, was, now } of shrank) console.error(`${key}  ${was} -> ${now}`);
  process.exit(1);
}

console.log(`Lint ratchet: no new findings (${diagnostics.length} known, tracked in ${BASELINE}).`);
