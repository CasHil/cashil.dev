import { readFileSync, readdirSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { chromium } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";
import type { Browser } from "playwright";
import { preview } from "vite";
import { z } from "zod";

interface Variant {
  lang: "en" | "nl";
  dark: boolean;
  width: number;
}

const BUDGETS = z.object({ assets: z.record(z.string(), z.number()), page: z.number() }).parse(JSON.parse(readFileSync("budgets.json", "utf8")));
const ROUTES = ["/", "/work-experience", "/projects", "/education", "/cv"];
const VARIANTS: Variant[] = [
  { lang: "en", dark: false, width: 1280 },
  { lang: "nl", dark: true, width: 1280 },
  { lang: "en", dark: true, width: 390 },
  { lang: "nl", dark: false, width: 390 },
];
const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];
const kb = (bytes: number): string => `${(bytes / 1000).toFixed(1)} kB`;

function assetProblems(): string[] {
  return readdirSync("dist/assets").flatMap((name) => {
    const kind = name.split(".").pop() ?? "";
    const budget = BUDGETS.assets[kind];
    if (budget === undefined) return [];
    const size = gzipSync(readFileSync(`dist/assets/${name}`), { level: 9 }).length;
    return size > budget
      ? [`dist/assets/${name}: ${kb(size)} gzipped, budget ${kb(budget)} for .${kind}. WHY: every visitor downloads it before the page works. FIX: drop the dependency or code that grew it, or load it lazily on the page that needs it; never raise the budget in the same PR.`]
      : [];
  });
}

async function visit(browser: Browser, base: string, route: string, { lang, dark, width }: Variant): Promise<string[]> {
  const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: dark ? "dark" : "light" });
  await context.addInitScript(([l, d]: [string, boolean]) => {
    localStorage.setItem("lang", l);
    localStorage.setItem("theme", d ? "dark" : "light");
  }, [lang, dark] satisfies [string, boolean]);
  const page = await context.newPage();
  let bytes = 0;
  page.on("response", async (response) => {
    const body = await response.body().catch(() => Buffer.alloc(0));
    bytes += gzipSync(body).length;
  });
  await page.goto(base + route, { waitUntil: "load" });
  await page.evaluate((d) => document.documentElement.classList.toggle("dark", d), dark);
  await page.waitForTimeout(300);
  const { violations } = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
  await context.close();
  const where = `${route} (${lang}, ${dark ? "dark" : "light"}, ${width}px)`;
  const problems = violations.map(
    (v) => `${where}: ${v.id} (${v.impact}) ${v.help}\n    ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join("\n    ")}\n    FIX: ${v.helpUrl}`,
  );
  if (bytes > BUDGETS.page) {
    problems.push(`${where}: ${kb(bytes)} transferred (gzipped), budget ${kb(BUDGETS.page)}. WHY: a slow first load on a phone loses the reader. FIX: compress or resize the image that grew it, or drop what isn't needed.`);
  }
  return problems;
}

const server = await preview({ preview: { port: 5179 }, logLevel: "silent" });
const browser = await chromium.launch(process.env["CHROMIUM_PATH"] ? { executablePath: process.env["CHROMIUM_PATH"] } : {});
const problems = [...assetProblems()];
for (const route of ROUTES) {
  for (const variant of VARIANTS) problems.push(...(await visit(browser, "http://localhost:5179", route, variant)));
}
await browser.close();
server.httpServer.close();

if (problems.length) {
  console.error(`Page check: ${problems.length} problem(s). Accessibility (axe, WCAG 2.2 AA) and the budgets in budgets.json.\n`);
  for (const p of problems) console.error(`- ${p}`);
  process.exit(1);
}
console.log(`Page check: ${ROUTES.length * VARIANTS.length} views pass axe (WCAG 2.2 AA) and stay within budgets.json.`);
