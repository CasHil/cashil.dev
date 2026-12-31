import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { loadTranslations, root } from "./load-translations.ts";
import { alertsIn, failsTheCheck, lineFor } from "./vale-alerts.ts";

const translations = await loadTranslations();

const SKIP_KEYS = new Set(["repositoryLink", "uri", "stack", "skills", "items", "year"]);

const isText = (text: string, key: string): boolean => !SKIP_KEYS.has(key) && /\s/.test(text);

function textsIn(value: unknown, key: string): string[] {
  if (typeof value === "string") return isText(value, key) ? [value] : [];
  if (Array.isArray(value)) return value.flatMap((entry: unknown) => textsIn(entry, typeof entry === "string" ? key : ""));
  if (typeof value !== "object" || value === null) return [];
  return Object.entries(value).flatMap(([childKey, child]) => textsIn(child, childKey));
}

fs.mkdirSync(path.join(root, ".vale-copy"), { recursive: true });
const files: string[] = [];
for (const [language, dictionary] of Object.entries(translations)) {
  const lines: string[] = [];
  for (const [section, content] of Object.entries(dictionary)) {
    const strings = textsIn(content, section);
    if (strings.length === 0) continue;
    lines.push(`<!-- ${section} -->`, "");
    for (const part of strings.flatMap((text) => text.split("\n"))) lines.push(part.replace(/\*\*(.+?)\*\*/g, "$1"), "");
  }
  const file = `.vale-copy/site.${language}.md`;
  fs.writeFileSync(path.join(root, file), lines.join("\n"), "utf-8");
  files.push(file);
}

const result = spawnSync("vale", ["--config", ".vale.ini", "--output=JSON", ...files], {
  stdio: ["inherit", "pipe", "inherit"],
  cwd: root,
  encoding: "utf-8",
});

if (result.error) {
  console.error("Vale is not installed or not on PATH. See https://vale.sh/docs/install");
  process.exit(2);
}
const alerts = alertsIn(result.stdout);
for (const alert of alerts) console.log(lineFor(alert));
console.log(`${alerts.filter(failsTheCheck).length} to fix, ${alerts.filter((alert) => !failsTheCheck(alert)).length} to weigh, in ${files.length} files.`);
process.exit(alerts.some(failsTheCheck) ? 1 : 0);
