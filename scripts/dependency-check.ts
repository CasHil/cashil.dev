import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import { readFileSync } from "node:fs";
import { z } from "zod";

const SHIPPED_LICENCES = new Set(["MIT", "MIT-0", "ISC", "0BSD", "BSD-2-Clause", "BSD-3-Clause", "Apache-2.0", "MIT OR Apache-2.0", "CC0-1.0", "BlueOak-1.0.0"]);
const NEVER = /\b(AGPL|SSPL|GPL-[23]|EUPL)/i;
const problems: string[] = [];
const licenceList = z.record(z.string(), z.array(z.object({ name: z.string() })));

function pnpm(args: string[]): SpawnSyncReturns<string> {
  return spawnSync("pnpm", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
}

const audit = pnpm(["audit", "--audit-level", "high"]);
if (audit.status !== 0) {
  problems.push(
    `Known vulnerabilities (high or critical):\n${audit.stdout.trim()}\nWHY: a dependency with a known hole can leak the CI secrets or the site's visitors. FIX: \`pnpm update <package>\`, or bump the package that pulls it in; for a transitive one with no fixed parent yet, add an override in pnpm-workspace.yaml.`,
  );
}

const elsewhere = readFileSync("pnpm-lock.yaml", "utf8").split("\n").filter((line) => /\btarball:|\btype: (git|directory)\b|^registry:/.test(line));
if (elsewhere.length) {
  problems.push(`pnpm-lock.yaml gets packages from outside the npm registry:\n${elsewhere.join("\n")}\nWHY: only the registry's copy is audited. FIX: use the published package, and let \`pnpm install\` write the lockfile.`);
}

function licences(args: string[]): [string, { name: string }[]][] {
  const run = pnpm(["licenses", "list", "--json", ...args]);
  return Object.entries(licenceList.parse(JSON.parse(run.stdout || "{}")));
}

for (const [licence, packages] of licences(["--prod"])) {
  if (SHIPPED_LICENCES.has(licence)) continue;
  problems.push(`${packages.map((p) => p.name).join(", ")} ship(s) to visitors under ${licence}. WHY: only permissive licences may be bundled into the site. FIX: pick another package, or add the licence to SHIPPED_LICENCES in this script once Casper has agreed to it.`);
}
for (const [licence, packages] of licences([])) {
  if (!NEVER.test(licence) || /LGPL/i.test(licence)) continue;
  problems.push(`${packages.map((p) => p.name).join(", ")}: ${licence}. WHY: strong copyleft can oblige the whole repo to follow its terms. FIX: pick another package.`);
}

if (problems.length) {
  console.error(`Dependency check: ${problems.length} problem(s).\n`);
  for (const p of problems) console.error(`- ${p}\n`);
  process.exit(1);
}
console.log("Dependency check: no high or critical vulnerabilities; shipped packages use permissive licences; no strong copyleft anywhere.");
