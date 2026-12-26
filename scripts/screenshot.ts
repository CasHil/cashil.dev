import { chromium, type Browser, type Page } from 'playwright';
import path from 'node:path';
import fs from 'node:fs';
import { preview } from 'vite';

const OUT = process.env['SCREENSHOT_OUT']
  ? path.resolve(process.env['SCREENSHOT_OUT'])
  : path.join(import.meta.dirname, '..', 'screenshots');

fs.mkdirSync(OUT, { recursive: true });

const settle = async (page: Page, ms: number): Promise<void> => {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(ms);
};

const DESKTOP_ROUTES = [
  { name: '01_overview_light', path: '/', dark: false },
  { name: '02_overview_dark', path: '/', dark: true },
  { name: '03_work_light', path: '/work-experience', dark: false },
  { name: '04_work_dark', path: '/work-experience', dark: true },
  { name: '04b_projects_light', path: '/projects', dark: false },
  { name: '04c_privacy_light', path: '/privacy', dark: false },
  { name: '05_education_light', path: '/education', dark: false },
  { name: '06_education_dark', path: '/education', dark: true },
  { name: '07_cv_light', path: '/cv', dark: false },
];

async function shootDesktop(page: Page, base: string): Promise<void> {
  for (const r of DESKTOP_ROUTES) {
    await page.goto(base + r.path, { waitUntil: 'networkidle' });
    if (r.dark) {
      await page.evaluate(() => document.documentElement.classList.add('dark'));
    } else {
      await page.evaluate(() => document.documentElement.classList.remove('dark'));
    }
    await settle(page, 400);
    const file = path.join(OUT, r.name + '.png');
    await page.screenshot({ path: file, fullPage: true });
    console.log('Saved desktop:', r.name);
  }
}

async function shootPhone(page: Page, base: string): Promise<void> {
  await page.goto(base + '/', { waitUntil: 'networkidle' });
  await page.evaluate(() => document.documentElement.classList.remove('dark'));
  await settle(page, 400);
  await page.screenshot({ path: path.join(OUT, '10_overview_mobile_light.png'), fullPage: true });

  await page.evaluate(() => document.documentElement.classList.add('dark'));
  await settle(page, 400);
  await page.screenshot({ path: path.join(OUT, '11_overview_mobile_dark.png'), fullPage: true });

  await page.goto(base + '/cv', { waitUntil: 'networkidle' });
  await page.evaluate(() => document.documentElement.classList.remove('dark'));
  await settle(page, 400);
  await page.screenshot({ path: path.join(OUT, '12_cv_mobile_light.png'), fullPage: true });

  await page.goto(base + '/work-experience', { waitUntil: 'networkidle' });
  await settle(page, 400);
  await page.screenshot({ path: path.join(OUT, '17_work_mobile_light.png'), fullPage: true });

  await page.goto(base + '/education', { waitUntil: 'networkidle' });
  await settle(page, 400);
  await page.screenshot({ path: path.join(OUT, '13_education_mobile_light.png'), fullPage: true });
}

const DUTCH_PHONE = [
  { route: '/cv', file: '14_cv_mobile_nl_360.png', log: true },
  { route: '/education', file: '15_education_mobile_nl_360.png', log: true },
  { route: '/work-experience', file: '18_work_mobile_nl_360.png', log: false },
  { route: '/', file: '16_overview_mobile_nl_360.png', log: true },
];

async function shootDutchPhone(browser: Browser, base: string): Promise<void> {
  const mobile360 = await browser.newContext({ viewport: { width: 360, height: 780 } });
  const nlPage = await mobile360.newPage();
  await mobile360.addInitScript(() => localStorage.setItem('lang', 'nl'));
  for (const { route, file, log } of DUTCH_PHONE) {
    await nlPage.goto(base + route, { waitUntil: 'networkidle' });
    await settle(nlPage, 400);
    await nlPage.screenshot({ path: path.join(OUT, file), fullPage: true });
    if (log) console.log(`Saved: ${file}`);
  }
}

async function shootNavigation(desktop: Page, phone: Page, base: string): Promise<void> {
  await desktop.goto(base + '/work-experience', { waitUntil: 'networkidle' });
  await desktop.evaluate(() => document.documentElement.classList.remove('dark'));
  await settle(desktop, 300);
  await desktop.screenshot({ path: path.join(OUT, '20_header_desktop.png'), clip: { x: 0, y: 0, width: 1280, height: 420 } });
  await phone.goto(base + '/', { waitUntil: 'networkidle' });
  await settle(phone, 300);
  await phone.screenshot({ path: path.join(OUT, '21_header_mobile.png') });
  await phone.evaluate(() => window.scrollTo(0, 900));
  await settle(phone, 300);
  await phone.screenshot({ path: path.join(OUT, '22_mobile_scrolled.png') });
  const menu = phone.locator('header button[aria-expanded]');
  if (await menu.isVisible()) {
    await menu.click();
    await settle(phone, 300);
    await phone.screenshot({ path: path.join(OUT, '23_mobile_menu_open.png') });
  }
  await phone.click('nav a[href="/education"]');
  await settle(phone, 700);
  await phone.screenshot({ path: path.join(OUT, '24_mobile_menu_followed.png') });
}

const PORT = Number(process.env['SCREENSHOT_PORT'] ?? 5178);
const server = process.env['SCREENSHOT_BASE'] ? null : await preview({
  preview: { port: PORT, strictPort: true },
});

const BASE = process.env['SCREENSHOT_BASE'] || `http://localhost:${PORT}`;
console.log('Shooting', BASE);

const browser = await chromium.launch();
const desktop = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
await shootDesktop(desktop, BASE);
const phone = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
await shootPhone(phone, BASE);
await shootDutchPhone(browser, BASE);
await shootNavigation(desktop, phone, BASE);

await browser.close();
server?.httpServer.close();
console.log('All screenshots captured successfully!');
process.exit(0);
