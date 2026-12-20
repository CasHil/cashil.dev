import path from "node:path";
import { fileURLToPath } from "node:url";
import { runnerImport } from "vite";

type SiteData = typeof import("./site-data.ts");

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export async function loadSiteData(): Promise<SiteData> {
  const { module } = await runnerImport<SiteData>(path.join(root, "scripts", "site-data.ts"), {
    configFile: false,
    logLevel: "silent",
  });
  return module;
}

export async function loadTranslations(): Promise<SiteData["translations"]> {
  return (await loadSiteData()).translations;
}
