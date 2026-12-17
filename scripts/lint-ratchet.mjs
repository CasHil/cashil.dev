import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const BASELINE = "lint/baseline.json";
const update = process.argv.includes("--update");

const run = spawnSync("pnpm", ["exec", "oxlint", "--type-aware", "-f", "json", "."], {
  encoding: "utf8",
  maxBuffer: 64 * 1024 * 1024,
});
if (!run.stdout) {
  console.error(run.stderr || "oxlint printed nothing");
  process.exit(2);
}
const { diagnostics } = JSON.parse(run.stdout);

const counts = {};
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

const baseline = existsSync(BASELINE) ? JSON.parse(readFileSync(BASELINE, "utf8")) : {};
const grew = [];
const shrank = [];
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
      console.error(`  line ${d.labels?.[0]?.span?.line ?? "?"}: ${d.message}${d.help ? `\n    ${d.help}` : ""}`);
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
