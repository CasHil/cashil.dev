import { chromium } from 'playwright';
import path from 'path';
import fs from 'fs';
import { preview } from 'vite';

const OUT = process.env.SCREENSHOT_OUT
  ? path.resolve(process.env.SCREENSHOT_OUT)
  : path.join(import.meta.dirname, '..', 'screenshots');

fs.mkdirSync(OUT, { recursive: true });

const settle = async (page, ms) => {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(ms);
};

await (async () => {
  const server = process.env.SCREENSHOT_BASE ? null : await preview({
    preview: { port: 5178 },
  });

  const BASE = process.env.SCREENSHOT_BASE || 'http://localhost:5178';
  console.log('Shooting', BASE);

  const browser = await chromium.launch();

  const desktopContext = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const dPage = await desktopContext.newPage();

  const DESKTOP_ROUTES = [
    { name: '01_overview_light', path: '/', dark: false },
    { name: '02_overview_dark', path: '/', dark: true },
    { name: '03_work_light', path: '/work-experience', dark: false },
    { name: '04_work_dark', path: '/work-experience', dark: true },
    { name: '04b_projects_light', path: '/projects', dark: false },
    { name: '05_education_light', path: '/education', dark: false },
    { name: '06_education_dark', path: '/education', dark: true },
    { name: '07_cv_light', path: '/cv', dark: false },
  ];

  for (const r of DESKTOP_ROUTES) {
    await dPage.goto(BASE + r.path, { waitUntil: 'networkidle' });
    if (r.dark) {
      await dPage.evaluate(() => document.documentElement.classList.add('dark'));
    } else {
      await dPage.evaluate(() => document.documentElement.classList.remove('dark'));
    }
    await settle(dPage, 400);
    const file = path.join(OUT, r.name + '.png');
    await dPage.screenshot({ path: file, fullPage: true });
    console.log('Saved desktop:', r.name);
  }

  const mobile390 = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const mPage = await mobile390.newPage();

  await mPage.goto(BASE + '/', { waitUntil: 'networkidle' });
  await mPage.evaluate(() => document.documentElement.classList.remove('dark'));
  await settle(mPage, 400);
  await mPage.screenshot({ path: path.join(OUT, '10_overview_mobile_light.png'), fullPage: true });

  await mPage.evaluate(() => document.documentElement.classList.add('dark'));
  await settle(mPage, 400);
  await mPage.screenshot({ path: path.join(OUT, '11_overview_mobile_dark.png'), fullPage: true });

  await mPage.goto(BASE + '/cv', { waitUntil: 'networkidle' });
  await mPage.evaluate(() => document.documentElement.classList.remove('dark'));
  await settle(mPage, 400);
  await mPage.screenshot({ path: path.join(OUT, '12_cv_mobile_light.png'), fullPage: true });

  await mPage.goto(BASE + '/work-experience', { waitUntil: 'networkidle' });
  await settle(mPage, 400);
  await mPage.screenshot({ path: path.join(OUT, '17_work_mobile_light.png'), fullPage: true });

  await mPage.goto(BASE + '/education', { waitUntil: 'networkidle' });
  await settle(mPage, 400);
  await mPage.screenshot({ path: path.join(OUT, '13_education_mobile_light.png'), fullPage: true });

  const mobile360 = await browser.newContext({ viewport: { width: 360, height: 780 } });
  const nlPage = await mobile360.newPage();

  await mobile360.addInitScript(() => localStorage.setItem('lang', 'nl'));
  await nlPage.goto(BASE + '/cv', { waitUntil: 'networkidle' });
  await settle(nlPage, 400);
  await nlPage.screenshot({ path: path.join(OUT, '14_cv_mobile_nl_360.png'), fullPage: true });
  console.log('Saved: 14_cv_mobile_nl_360.png');

  await nlPage.goto(BASE + '/education', { waitUntil: 'networkidle' });
  await settle(nlPage, 400);
  await nlPage.screenshot({ path: path.join(OUT, '15_education_mobile_nl_360.png'), fullPage: true });
  console.log('Saved: 15_education_mobile_nl_360.png');

  await nlPage.goto(BASE + '/work-experience', { waitUntil: 'networkidle' });
  await settle(nlPage, 400);
  await nlPage.screenshot({ path: path.join(OUT, '18_work_mobile_nl_360.png'), fullPage: true });

  await nlPage.goto(BASE + '/', { waitUntil: 'networkidle' });
  await settle(nlPage, 400);
  await nlPage.screenshot({ path: path.join(OUT, '16_overview_mobile_nl_360.png'), fullPage: true });
  console.log('Saved: 16_overview_mobile_nl_360.png');

  await dPage.goto(BASE + '/work-experience', { waitUntil: 'networkidle' });
  await dPage.evaluate(() => document.documentElement.classList.remove('dark'));
  await settle(dPage, 300);
  await dPage.screenshot({ path: path.join(OUT, '20_header_desktop.png'), clip: { x: 0, y: 0, width: 1280, height: 420 } });
  await mPage.goto(BASE + '/', { waitUntil: 'networkidle' });
  await settle(mPage, 300);
  await mPage.screenshot({ path: path.join(OUT, '21_header_mobile.png') });
  await mPage.evaluate(() => window.scrollTo(0, 900));
  await settle(mPage, 300);
  await mPage.screenshot({ path: path.join(OUT, '22_mobile_scrolled.png') });
  await mPage.click('nav a[href="/education"]');
  await mPage.waitForTimeout(120);
  await mPage.screenshot({ path: path.join(OUT, '23_mobile_nav_sliding.png'), clip: { x: 0, y: 744, width: 390, height: 100 } });
  await mPage.waitForTimeout(500);
  await mPage.screenshot({ path: path.join(OUT, '24_mobile_nav_rest.png'), clip: { x: 0, y: 744, width: 390, height: 100 } });

  await browser.close();
  server?.httpServer.close();
  console.log('All screenshots captured successfully!');
  process.exit(0);
})();
