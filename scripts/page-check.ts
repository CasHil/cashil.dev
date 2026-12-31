import { readFileSync, readdirSync } from "node:fs";
import { availableParallelism } from "node:os";
import { gzipSync } from "node:zlib";
import { chromium } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";
import type { Browser, BrowserContextOptions, Locator, Page } from "playwright";
import { preview } from "vite";
import { z } from "zod";
import { reaches } from "./page-check.size.ts";

interface Variant {
  lang: "en" | "nl";
  dark: boolean;
  width: number;
}

const BUDGETS = z.object({ assets: z.record(z.string(), z.number()), page: z.number() }).parse(JSON.parse(readFileSync("budgets.json", "utf8")));
const ROUTES = ["/", "/work-experience", "/projects", "/education", "/cv", "/privacy"];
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

const MENU_FIX = "FIX: see the phone menu in src/components/layout/Masthead.tsx and the [data-menu] rules in src/index.css.";

async function phonePage(browser: Browser, base: string, width: number, options: BrowserContextOptions = {}): Promise<Page> {
  const context = await browser.newContext({ viewport: { width, height: 844 }, ...options });
  const page = await context.newPage();
  await page.goto(`${base}/work-experience`, { waitUntil: "load" });
  return page;
}

async function rowProblems(page: Page): Promise<string[]> {
  const problems: string[] = [];
  for (const row of await page.locator("#site-menu a, #site-menu button").filter({ visible: true }).all()) {
    const height = (await row.boundingBox())?.height ?? 0;
    const size = await row.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    if (!reaches(height, 48) || size < 18) problems.push(`menu row "${await row.textContent()}" is ${height}px tall at ${size}px text, needs 48px and 18px`);
  }
  return problems;
}

async function closedProblems(page: Page, button: Locator): Promise<string[]> {
  const box = (await button.boundingBox()) ?? { width: 0, height: 0 };
  const small = reaches(Math.min(box.width, box.height), 48) ? [] : [`phone menu button is ${box.width}x${box.height}, needs 48x48 or more`];
  const shown = (await page.locator("header nav a").first().isVisible()) ? ["the page links show on a phone before the menu is opened"] : [];
  return [...small, ...shown];
}

async function groupingProblems(page: Page): Promise<string[]> {
  const mixed = await page.locator("#site-menu nav").locator("button, [data-external-link]").count();
  const external = page.locator("#site-menu [data-external-link]").filter({ visible: true });
  const settings = page.locator("#site-menu section").filter({ has: page.locator("button") }).filter({ hasNot: page.locator("a") });
  const dot = await page.locator("#site-menu nav a[aria-current=page]").evaluate((el) => getComputedStyle(el, "::before").content !== "none");
  return [
    ...(mixed > 0 ? ["the page list also holds settings or links to other sites; keep it to this site's pages"] : []),
    ...((await external.count()) > 0 ? ["the menu links to another site; keep it to this site's pages and settings (the home page links the blog)"] : []),
    ...((await settings.count()) !== 1 ? ["language and theme are not in one labelled settings group of their own"] : []),
    ...(dot ? ["the current page is marked with a decorative dot; use aria-current and the sunflower tab"] : []),
  ];
}

async function sides(page: Page, selector: string): Promise<{ left: number; right: number }> {
  const { x, width } = (await page.locator(selector).first().boundingBox()) ?? { x: 0, width: 0 };
  return { left: x, right: x + width };
}

async function nameEdges(page: Page): Promise<number[]> {
  return await page.locator("#site-menu nav a .menu-name").evaluateAll((names) =>
    names.map((name) => {
      const text = document.createRange();
      text.selectNodeContents(name);
      return text.getBoundingClientRect().left;
    }),
  );
}

async function spillProblems(page: Page): Promise<string[]> {
  const settings = await sides(page, "[data-phone-settings]");
  const problems: string[] = [];
  for (const button of await page.locator("[data-phone-settings] button").all()) {
    const { x, width } = (await button.boundingBox()) ?? { x: 0, width: 0 };
    const past = Math.round(Math.max(settings.left - x, x + width - settings.right));
    if (past > 1) problems.push(`"${(await button.getAttribute("aria-label")) ?? (await button.textContent())}" sticks out ${past}px past the page margin`);
  }
  return problems;
}

async function marginProblems(page: Page): Promise<string[]> {
  const header = await sides(page, "header");
  const margin = (await sides(page, "header a")).left - header.left;
  const settings = await sides(page, "[data-phone-settings]");
  const names = await nameEdges(page);
  if (names.length === 0) return ["the open menu has no page names (#site-menu nav a .menu-name)"];
  const off = [...names.map((left) => left - header.left), settings.left - header.left, header.right - settings.right].filter((edge) => Math.abs(edge - margin) > 1);
  return off.length > 0 ? [`the open menu leaves the ${margin}px page margin (found ${off.join(", ")}px); page names, settings and header share one left and one right edge`] : [];
}

async function openMenuProblems(page: Page): Promise<string[]> {
  const button = page.locator("header button[aria-expanded]");
  if (!(await button.isVisible())) return ["no visible menu button (header button[aria-expanded]) on a phone"];
  const problems = await closedProblems(page, button);
  await button.click();
  if ((await button.getAttribute("aria-expanded")) !== "true") problems.push("the menu button does not set aria-expanded=true");
  problems.push(...(await rowProblems(page)), ...(await groupingProblems(page)), ...(await marginProblems(page)), ...(await spillProblems(page)));
  const { violations } = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
  problems.push(...violations.map((v) => `open phone menu: ${v.id} ${v.help}`));
  if (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)) problems.push("the open menu scrolls sideways");
  await page.keyboard.press("Escape");
  const closed = await button.evaluate((el) => el === document.activeElement && el.getAttribute("aria-expanded") === "false");
  if (!closed) problems.push("Escape does not close the menu and focus its button");
  return problems;
}

async function menuProblems(browser: Browser, base: string): Promise<string[]> {
  const phone = await phonePage(browser, base, 320);
  const problems = await openMenuProblems(phone);
  const dutch = await phonePage(browser, base, 320, { locale: "nl-NL" });
  await dutch.locator("header button[aria-expanded]").click();
  problems.push(...(await spillProblems(dutch)).map((p) => `in Dutch, ${p}`));
  const noJs = await phonePage(browser, base, 390, { javaScriptEnabled: false });
  if (!(await noJs.locator("header nav a").first().isVisible())) problems.push("without JavaScript the page links are hidden");
  const desktop = await phonePage(browser, base, 1280);
  if ((await desktop.locator("header button[aria-expanded]").isVisible()) || !(await desktop.locator("header nav a").first().isVisible())) problems.push("at desktop width the menu button shows or the links hide");
  return problems.map((p) => `Phone menu: ${p}. ${MENU_FIX}`);
}

const server = await preview({ preview: { port: 5179 }, logLevel: "silent" });
const browser = await chromium.launch(process.env["CHROMIUM_PATH"] ? { executablePath: process.env["CHROMIUM_PATH"] } : {});
const problems = [...assetProblems(), ...(await menuProblems(browser, "http://localhost:5179"))];
const views = ROUTES.flatMap((route) => VARIANTS.map((variant) => ({ route, variant }))).values();
const visitNext = async (): Promise<void> => {
  for (const { route, variant } of views) problems.push(...(await visit(browser, "http://localhost:5179", route, variant)));
};
await Promise.all(Array.from({ length: availableParallelism() }, visitNext));
await browser.close();
server.httpServer.close();

if (problems.length) {
  console.error(`Page check: ${problems.length} problem(s). Accessibility (axe, WCAG 2.2 AA) and the budgets in budgets.json.\n`);
  for (const p of problems) console.error(`- ${p}`);
  process.exit(1);
}
console.log(`Page check: ${ROUTES.length * VARIANTS.length} views pass axe (WCAG 2.2 AA) and stay within budgets.json.`);
