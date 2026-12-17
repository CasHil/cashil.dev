import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const CRAP_LIMIT = 30;
const CACHE = "node_modules/.cache/crap";
const COVERAGE = `${CACHE}/coverage`;

const HELP = `WHY: CRAP = complexity² × (1 − coverage)³ + complexity. A function over ${CRAP_LIMIT} is both branchy and badly tested, so a change to it breaks things nobody sees. FIX: test each branch of it, or split it into smaller functions (each one simple enough to test).`;

function sh(command, args) {
  const run = spawnSync(command, args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (run.status !== 0 && !run.stdout) {
    console.error(run.stderr || `${command} ${args.join(" ")} failed`);
    process.exit(2);
  }
  return run.stdout;
}

function measureCoverage() {
  sh("pnpm", [
    "exec", "vitest", "run", "--silent", "--coverage", "--coverage.reporter=json",
    `--coverage.reportsDirectory=${COVERAGE}`, "--coverage.include=src/**", "--coverage.include=functions/**",
  ]);
  return JSON.parse(readFileSync(`${COVERAGE}/coverage-final.json`, "utf8"));
}

function measureComplexity() {
  mkdirSync(CACHE, { recursive: true });
  const config = `${CACHE}/oxlintrc.json`;
  writeFileSync(config, JSON.stringify({ plugins: [], categories: {}, rules: { complexity: ["error", { max: 1 }] } }));
  const { diagnostics } = JSON.parse(sh("pnpm", ["exec", "oxlint", "-c", config, "-f", "json", "src", "functions"]));
  return diagnostics.filter(({ filename }) => !/\.test\.tsx?$/.test(filename));
}

function lineOf(source, offset) {
  return source.slice(0, offset).split("\n").length;
}

function coveredShare(fileCoverage, firstLine, lastLine) {
  const inside = Object.entries(fileCoverage?.statementMap ?? {}).filter(
    ([, { start }]) => start.line >= firstLine && start.line <= lastLine,
  );
  if (!fileCoverage || inside.length === 0) return 0;
  return inside.filter(([id]) => fileCoverage.s[id] > 0).length / inside.length;
}

function crapScore(complexity, coverage) {
  return complexity ** 2 * (1 - coverage) ** 3 + complexity;
}

export function crapFindings() {
  const coverage = measureCoverage();
  return measureComplexity().flatMap(({ filename, message, labels }) => {
    const [, name, complexity] = message.match(/^(?:function|method) `?(.*?)`? has a complexity of (\d+)/) ?? [];
    const span = labels?.[0]?.span;
    if (!complexity || !span) return [];
    const source = readFileSync(filename, "utf8");
    const share = coveredShare(coverage[resolve(filename)], span.line, lineOf(source, span.offset + span.length));
    const score = crapScore(Number(complexity), share);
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
