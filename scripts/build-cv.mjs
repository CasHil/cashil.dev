// Writes the LaTeX CVs from the site copy and compiles them to public/cv/ with Tectonic.
// Fails when Tectonic is missing or a CV runs onto a second page. Usage: pnpm run build:cv
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { writeCvTex } from "./generate-cv-tex.mjs";
import { root } from "./load-translations.mjs";

const probe = spawnSync("tectonic", ["--version"], { encoding: "utf-8" });
if (probe.error) {
  console.error(
    "Tectonic is not installed. macOS: brew install tectonic. Windows: scoop install tectonic. " +
      "Linux and others: https://tectonic-typesetting.github.io/en-US/install.html",
  );
  process.exit(1);
}

const outDir = path.join(root, "public", "cv");
fs.mkdirSync(outDir, { recursive: true });
const workDir = fs.mkdtempSync(path.join(os.tmpdir(), "cv-"));

let failed = false;
for (const texFile of await writeCvTex()) {
  const name = path.basename(texFile, ".tex");
  const run = spawnSync("tectonic", ["-Z", "deterministic-mode", "--keep-logs", "--outdir", workDir, texFile], {
    encoding: "utf-8",
  });
  if (run.status !== 0) {
    console.error(run.stdout, run.stderr);
    console.error(`Tectonic could not compile cv/${name}.tex`);
    failed = true;
    continue;
  }
  const log = fs.readFileSync(path.join(workDir, `${name}.log`), "utf-8");
  const pages = Number(log.match(/Output written on .*?\((\d+) pages?/)?.[1]);
  if (pages !== 1) {
    console.error(
      `cv/${name}.tex is ${pages} pages; the CV must fit on one. Cut copy in src/i18n/locales (cv.ts, experience.ts, education.ts).`,
    );
    failed = true;
    continue;
  }
  fs.copyFileSync(path.join(workDir, `${name}.pdf`), path.join(outDir, `${name}.pdf`));
  console.log(`public/cv/${name}.pdf: 1 page`);
}

fs.rmSync(workDir, { recursive: true, force: true });
process.exit(failed ? 1 : 0);
