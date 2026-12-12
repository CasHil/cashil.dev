// Compiles scripts/site-data.ts (the site copy and contact links) to plain ESM with Vite,
// so Node scripts read exactly what the site renders.
import { build } from "vite";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const outDir = path.join(root, ".vale-copy");

export async function loadSiteData() {
  fs.mkdirSync(outDir, { recursive: true });
  await build({
    configFile: false,
    logLevel: "silent",
    publicDir: false,
    build: {
      ssr: path.join(root, "scripts", "site-data.ts"),
      outDir,
      emptyOutDir: false,
      rollupOptions: { output: { entryFileNames: "translations.mjs" } },
    },
  });
  const bundle = pathToFileURL(path.join(outDir, "translations.mjs"));
  return import(`${bundle.href}?t=${Date.now()}`);
}

export async function loadTranslations() {
  return (await loadSiteData()).translations;
}
