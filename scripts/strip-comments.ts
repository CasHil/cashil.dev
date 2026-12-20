import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { oxlintReport } from "./findings.ts";

const run = spawnSync("pnpm", ["exec", "oxlint", "-A", "all", "-D", "guardrails/no-comments", "-f", "json", "."], {
  encoding: "utf8",
  maxBuffer: 64 * 1024 * 1024,
});
const { diagnostics } = oxlintReport.parse(JSON.parse(run.stdout));

const spansByFile = new Map<string, [number, number][]>();
for (const d of diagnostics) {
  if (d.code !== "guardrails(no-comments)") continue;
  const span = d.labels?.[0]?.span;
  if (span?.offset === undefined || span.length === undefined) continue;
  const { offset, length } = span;
  const spans = spansByFile.get(d.filename) ?? [];
  spans.push([offset, offset + length]);
  spansByFile.set(d.filename, spans);
}

for (const [file, spans] of spansByFile) {
  const bytes = Buffer.from(readFileSync(file, "utf8"));
  const PLACEHOLDER = "\uE000";
  const before = bytes.toString("utf8");
  let marked = Buffer.from(before);
  for (const [start, end] of spans.toSorted((a, b) => b[0] - a[0])) {
    marked = Buffer.concat([marked.subarray(0, start), Buffer.from(PLACEHOLDER), marked.subarray(end)]);
  }
  const text = marked
    .toString("utf8")
    .split("\n")
    .filter((line) => !/^\s*(\{\s*\uE000\s*\}|\uE000)\s*$/.test(line))
    .map((line) => line.replaceAll(PLACEHOLDER, "").replace(/[ \t]+$/, ""))
    .join("\n");
  writeFileSync(file, text);
  console.log(`${file}: removed ${spans.length} comment(s)`);
}
