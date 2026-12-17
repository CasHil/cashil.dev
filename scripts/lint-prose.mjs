import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { loadTranslations, root } from "./load-translations.mjs";

const translations = await loadTranslations();

const SKIP_KEYS = new Set(["repositoryLink", "uri", "stack", "skills", "items", "year"]);

function collect(value, key, out) {
  if (typeof value === "string") {
    if (!SKIP_KEYS.has(key) && /\s/.test(value)) out.push(value);
  } else if (Array.isArray(value)) {
    for (const entry of value) collect(entry, typeof entry === "string" ? key : "", out);
  } else if (value && typeof value === "object") {
    for (const [childKey, child] of Object.entries(value)) collect(child, childKey, out);
  }
}

const files = [];
for (const [language, dictionary] of Object.entries(translations)) {
  const lines = [];
  for (const [section, content] of Object.entries(dictionary)) {
    const strings = [];
    collect(content, section, strings);
    if (strings.length === 0) continue;
    lines.push(`<!-- ${section} -->`, "");
    for (const text of strings) {
      for (const part of text.split("\n")) lines.push(part.replace(/\*\*(.+?)\*\*/g, "$1"), "");
    }
  }
  const file = `.vale-copy/site.${language}.md`;
  fs.writeFileSync(path.join(root, file), lines.join("\n"), "utf-8");
  files.push(file);
}

const result = spawnSync("vale", ["--config", ".vale.ini", ...files], {
  stdio: "inherit",
  cwd: root,
});

if (result.error) {
  console.error("Vale is not installed or not on PATH. See https://vale.sh/docs/install");
  process.exit(2);
}
process.exit(result.status ?? 1);
