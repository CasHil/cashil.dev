import { execFileSync } from "node:child_process";

const CAP = 400;
const NOT_COUNTED = [/(^|\/)pnpm-lock\.yaml$/, /^lint\/baseline\.json$/, /\.(png|jpe?g|webp|gif|svg|pdf|woff2?)$/];
const WAIVER = /^## Why this can't be split\s*\n+\s*(?!<!--)\S/im;

const [base = "origin/main"] = process.argv.slice(2);
const numstat = execFileSync("git", ["diff", "--numstat", `${base}...HEAD`], { encoding: "utf8" });
const files = numstat
  .trim()
  .split("\n")
  .filter(Boolean)
  .map((line) => {
    const [added, removed, file = ""] = line.split("\t");
    return { file, lines: (Number(added) || 0) + (Number(removed) || 0) };
  })
  .filter(({ file }) => !NOT_COUNTED.some((pattern) => pattern.test(file)));
const total = files.reduce((sum, { lines }) => sum + lines, 0);

if (total <= CAP) {
  console.log(`PR size: ${total} changed lines (cap ${CAP}).`);
  process.exit(0);
}
if (WAIVER.test(process.env["BODY"] ?? "")) {
  console.log(`PR size: ${total} changed lines, over the cap of ${CAP}; the description says why it can't be split.`);
  process.exit(0);
}
const biggest = files.toSorted((a, b) => b.lines - a.lines).slice(0, 5);
console.error(`PR size: ${total} changed lines, over the cap of ${CAP} (lockfiles, the lint baseline and images don't count).
WHY: a big PR hides mistakes from review, and its proof can't show everything that changed.
FIX: split it into PRs that each do one thing (stack them if they depend on each other). If it really can't be split, add a "## Why this can't be split" section with the reason to the description.
Biggest files:
${biggest.map(({ file, lines }) => `  ${lines}\t${file}`).join("\n")}`);
process.exit(1);
