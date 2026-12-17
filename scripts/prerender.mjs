// Writes every page of the built site as its own HTML file, so a crawler that
// runs no JavaScript (ClaudeBot, PerplexityBot and, almost always, GPTBot)
// reads the page and not an empty <div id="root">. Also writes sitemap.xml and
// a 404 page. Runs after `vite build` and `vite build --ssr` (see package.json).
//
// Cloudflare Pages serves dist/education.html at /education, and 404.html with
// status 404 for any address that has no file.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
const { render, ROUTES } = await import(pathToFileURL(path.join(root, "dist-ssr", "render.js")).href);

const template = fs.readFileSync(path.join(dist, "index.html"), "utf8");
const SITE = "https://cashil.dev";

const escape = (text) =>
  text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Puts `value` into the one place `pattern` finds, or fails the build. */
function swap(html, pattern, value, what) {
  if (!(typeof pattern === "string" ? html.includes(pattern) : pattern.test(html))) throw new Error(`prerender: index.html has no ${what}`);
  return html.replace(pattern, value);
}

function page(url) {
  const { html, head } = render(url);
  let out = template;
  out = swap(out, /<title>[^<]*<\/title>/, `<title>${escape(head.title)}</title>`, "<title>");
  out = swap(out, /(<meta\s+name="description"\s+content=")[^"]*"/, `$1${escape(head.description)}"`, "description");
  out = swap(out, /(<meta property="og:title" content=")[^"]*"/, `$1${escape(head.title)}"`, "og:title");
  out = swap(out, /(<meta\s+property="og:description"\s+content=")[^"]*"/, `$1${escape(head.description)}"`, "og:description");
  if (head.url) {
    out = swap(out, /(<link rel="canonical" href=")[^"]*"/, `$1${head.url}"`, "canonical");
    out = swap(out, /(<meta property="og:url" content=")[^"]*"/, `$1${head.url}"`, "og:url");
  } else {
    out = swap(out, /\s*<link rel="canonical" href="[^"]*" \/>/, "", "canonical");
    out = swap(out, /\s*<meta property="og:url" content="[^"]*" \/>/, "", "og:url");
    out = out.replace("</title>", `</title>\n    <meta name="robots" content="noindex" />`);
  }
  return swap(out, '<div id="root"></div>', `<div id="root">${html}</div>`, '<div id="root">');
}

const fileFor = (route) => (route === "/" ? "index.html" : `${route.slice(1)}.html`);

for (const route of ROUTES) {
  fs.writeFileSync(path.join(dist, fileFor(route)), page(route));
  console.log(`dist/${fileFor(route)}: ${route}`);
}
fs.writeFileSync(path.join(dist, "404.html"), page("/404"));
console.log("dist/404.html: not found");

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${ROUTES.map((route) => `  <url><loc>${SITE}${route}</loc></url>`).join("\n")}
</urlset>
`;
fs.writeFileSync(path.join(dist, "sitemap.xml"), sitemap);
console.log(`dist/sitemap.xml: ${ROUTES.length} pages`);
