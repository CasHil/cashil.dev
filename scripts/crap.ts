import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { z } from "zod";
import { oxlintReport, type Finding } from "./findings.ts";

const CRAP_LIMIT = 30;
const CACHE = "node_modules/.cache/crap";
const COVERAGE = `${CACHE}/coverage`;

const HELP = `WHY: CRAP = complexity² × (1 − coverage)³ + complexity. A function over ${CRAP_LIMIT} is both branchy and badly tested, so a change to it breaks things nobody sees. FIX: test each branch of it, or split it into smaller functions (each one simple enough to test).`;

const fileCoverageSchema = z.object({
  statementMap: z.record(z.string(), z.object({ start: z.object({ line: z.number() }) })),
  s: z.record(z.string(), z.number()),
});
type FileCoverage = z.infer<typeof fileCoverageSchema>;

function sh(command: string, args: string[]): string {
  const run = spawnSync(command, args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (run.status !== 0 && !run.stdout) {
    console.error(run.stderr || `${command} ${args.join(" ")} failed`);
    process.exit(2);
  }
  return run.stdout;
}

function measureCoverage(): Record<string, FileCoverage> {
  sh("pnpm", [
    "exec", "vitest", "run", "--silent", "--coverage", "--coverage.reporter=json",
    `--coverage.reportsDirectory=${COVERAGE}`, "--coverage.include=src/**", "--coverage.include=functions/**",
  ]);
  return z.record(z.string(), fileCoverageSchema).parse(JSON.parse(readFileSync(`${COVERAGE}/coverage-final.json`, "utf8")));
}

function measureComplexity(): Finding[] {
  mkdirSync(CACHE, { recursive: true });
  const config = `${CACHE}/oxlintrc.json`;
  writeFileSync(config, JSON.stringify({ plugins: [], categories: {}, rules: { complexity: ["error", { max: 1 }] } }));
  const { diagnostics } = oxlintReport.parse(JSON.parse(sh("pnpm", ["exec", "oxlint", "-c", config, "-f", "json", "src", "functions"])));
  return diagnostics.filter(({ code, filename }) => code === "eslint(complexity)" && !/\.test\.tsx?$/.test(filename));
}

export function complexityIn(message: string): { name: string; complexity: number } {
  const [, name, complexity] = message.match(/^[a-z ]+?(?: `(.*?)`)? has a complexity of (\d+)/) ?? [];
  if (complexity === undefined) throw new Error(`Oxlint words its complexity finding in a new way: ${message}`);
  return { name: name ?? "unnamed function", complexity: Number(complexity) };
}

function lineOf(source: string, offset: number): number {
  return source.slice(0, offset).split("\n").length;
}

function coveredShare(fileCoverage: FileCoverage | undefined, firstLine: number, lastLine: number): number {
  const inside = Object.entries(fileCoverage?.statementMap ?? {}).filter(
    ([, { start }]) => start.line >= firstLine && start.line <= lastLine,
  );
  if (!fileCoverage || inside.length === 0) return 0;
  return inside.filter(([id]) => (fileCoverage.s[id] ?? 0) > 0).length / inside.length;
}

function crapScore(complexity: number, coverage: number): number {
  return complexity ** 2 * (1 - coverage) ** 3 + complexity;
}

export function crapFindings(): Finding[] {
  const coverage = measureCoverage();
  return measureComplexity().flatMap(({ filename, message, labels }) => {
    const { name, complexity } = complexityIn(message);
    const span = labels?.[0]?.span;
    if (!span) return [];
    const source = readFileSync(filename, "utf8");
    const share = coveredShare(coverage[resolve(filename)], span.line, lineOf(source, (span.offset ?? 0) + (span.length ?? 0)));
    const score = crapScore(complexity, share);
    if (score <= CRAP_LIMIT) return [];
    return [{
      filename,
      code: "crap(score)",
      message: `${name}: CRAP ${score.toFixed(1)} (complexity ${complexity}, ${Math.round(share * 100)}% of its statements tested)`,
      help: HELP,
      labels: [{ span: { line: span.line } }],
    }];
  });
}
