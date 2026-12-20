import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { chromium, type Browser } from 'playwright';
import { z } from 'zod';

interface View {
  suffix: string;
  viewport: { width: number; height: number };
  colorScheme: 'light' | 'dark';
}

export const VIEWS: View[] = [
  { suffix: 'light', viewport: { width: 1280, height: 900 }, colorScheme: 'light' },
  { suffix: 'dark', viewport: { width: 1280, height: 900 }, colorScheme: 'dark' },
  { suffix: 'mobile_light', viewport: { width: 390, height: 844 }, colorScheme: 'light' },
];

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.gif': 'image/gif', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff',
  '.ttf': 'font/ttf', '.pdf': 'application/pdf', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml', '.wasm': 'application/wasm',
};

export function slugFor(route: string): string {
  const words = route.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  return words.length ? words.join('-') : 'home';
}

export function fileFor(index: number, route: string, view: View): string {
  return `${String(index + 1).padStart(2, '0')}_${slugFor(route)}_${view.suffix}.png`;
}

export function resolveFile(root: string, urlPath: string): string | null {
  const clean = decodeURIComponent(urlPath.split('?')[0] ?? '').replace(/\/+$/, '') || '/';
  const tries = clean === '/' ? ['index.html'] : [clean, `${clean}.html`, `${clean}/index.html`];
  for (const t of tries) {
    const file = path.join(root, t);
    if (file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()) return file;
  }
  const notFound = path.join(root, '404.html');
  return fs.existsSync(notFound) ? notFound : null;
}

function serve(root: string): Promise<http.Server> {
  const server = http.createServer((req, res) => {
    const file = resolveFile(root, req.url ?? '/');
    if (!file) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(file.endsWith('404.html') && !req.url?.endsWith('404.html') ? 404 : 200, {
      'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream',
    });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((done) => server.listen(0, '127.0.0.1', () => done(server)));
}

async function shoot(browser: Browser, base: string, routes: string[], out: string): Promise<void> {
  for (const view of VIEWS) {
    const context = await browser.newContext({ viewport: view.viewport, colorScheme: view.colorScheme });
    const page = await context.newPage();
    for (const [index, route] of routes.entries()) {
      await page.goto(base + route, { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(800);
      await page.screenshot({ path: path.join(out, fileFor(index, route, view)), fullPage: true });
    }
    await context.close();
  }
}

if (import.meta.main) {
  const [distArg, routesArg, outArg] = process.argv.slice(2);
  if (!distArg || !routesArg || !outArg) {
    console.error('Usage: node proof/shoot.ts <dist-dir> <routes as JSON, like ["/","/about"]> <out-dir>');
    process.exit(2);
  }
  const routes = z.array(z.string()).parse(JSON.parse(routesArg));
  const out = path.resolve(outArg);
  fs.mkdirSync(out, { recursive: true });
  const server = await serve(path.resolve(distArg));
  const executablePath = process.env['CHROMIUM_PATH'];
  const browser = await chromium.launch(executablePath ? { executablePath } : {});
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  await shoot(browser, `http://127.0.0.1:${port}`, routes, out);
  await browser.close();
  server.close();
  console.log(`Shot ${routes.length} routes in ${VIEWS.length} views into ${out}`);
}
