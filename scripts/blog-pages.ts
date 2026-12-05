// Build step for the blog. The site is a single-page app, so without this a
// shared link to a post would show the home page's title and description, and
// search engines would see an empty page. After Vite writes dist/, this:
//   - writes dist/blog.html and dist/blog/<slug>.html with the
//     right title, description and address, and the post's summary for
//     visitors without JavaScript;
//   - writes an RSS feed per language: /rss.xml (English) and /rss.nl.xml;
//   - writes dist/sitemap.xml with every page and every post.
// Cloudflare Pages serves /blog/<slug> from blog/<slug>.html without a
// redirect, and a static file wins over the catch-all in public/_redirects.
// Drafts are left out. With no posts the blog pages and feeds are not written.
import fs from "node:fs";
import path from "node:path";
import { parse } from "yaml";
import type { Plugin } from "vite";
import { PostMeta, collectPosts, postPath, BLOG_PATH } from "../src/blog/meta.ts";

const SITE_URL = "https://cashil.dev";
const PAGES = ["/", "/work-experience", "/education", "/cv"];

const escape = (text: string) =>
  text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/** The front matter between the two --- lines at the top of an MDX file. */
export function frontMatter(source: string): Partial<PostMeta> | undefined {
  const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  return match ? parse(match[1]) : undefined;
}

export function readPosts(root: string) {
  const dir = path.join(root, "content", "blog");
  const files: Record<string, Partial<PostMeta> | undefined> = {};
  if (fs.existsSync(dir)) {
    for (const slug of fs.readdirSync(dir)) {
      const folder = path.join(dir, slug);
      if (!fs.statSync(folder).isDirectory()) continue;
      for (const file of fs.readdirSync(folder).filter((name) => name.endsWith(".mdx"))) {
        files[`/content/blog/${slug}/${file}`] = frontMatter(
          fs.readFileSync(path.join(folder, file), "utf-8")
        );
      }
    }
  }
  return collectPosts(files, false);
}

interface Page {
  title: string;
  description: string;
  path: string;
  type: "website" | "article";
  noscript: string;
}

/** The built index.html with the head and the fallback text of another page. */
function pageHtml(template: string, page: Page) {
  const url = `${SITE_URL}${page.path}`;
  const title = escape(page.title);
  const description = escape(page.description);
  return template
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${title}</title>`)
    .replace(/(<meta\s+name="description"\s+content=")[^"]*(")/, `$1${description}$2`)
    .replace(/(<meta\s+property="og:title"\s+content=")[^"]*(")/, `$1${title}$2`)
    .replace(/(<meta\s+property="og:description"\s+content=")[^"]*(")/, `$1${description}$2`)
    .replace(/(<meta\s+property="og:url"\s+content=")[^"]*(")/, `$1${url}$2`)
    .replace(/(<meta\s+property="og:type"\s+content=")[^"]*(")/, `$1${page.type}$2`)
    .replace(/(<link\s+rel="canonical"\s+href=")[^"]*(")/, `$1${url}$2`)
    .replace(/<noscript>[\s\S]*?<\/noscript>/, `<noscript>${page.noscript}</noscript>`);
}

function feed(language: "en" | "nl", posts: ReturnType<typeof readPosts>) {
  const title = language === "nl" ? "Blog van Casper Hildebrand" : "Blog of Casper Hildebrand";
  const self = `${SITE_URL}/${language === "nl" ? "rss.nl.xml" : "rss.xml"}`;
  const items = posts
    .map((post) => {
      const meta = post[language];
      const url = `${SITE_URL}${postPath(post.slug)}`;
      return [
        "    <item>",
        `      <title>${escape(meta.title)}</title>`,
        `      <link>${url}</link>`,
        `      <guid>${url}#${language}</guid>`,
        `      <pubDate>${new Date(`${post.date}T08:00:00Z`).toUTCString()}</pubDate>`,
        `      <description>${escape(meta.summary)}</description>`,
        "    </item>",
      ].join("\n");
    })
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${title}</title>
    <link>${SITE_URL}${BLOG_PATH}</link>
    <atom:link href="${self}" rel="self" type="application/rss+xml" />
    <description>${title}</description>
    <language>${language === "nl" ? "nl-NL" : "en-GB"}</language>
${items}
  </channel>
</rss>
`;
}

function sitemap(paths: string[]) {
  const urls = paths.map((p) => `  <url><loc>${SITE_URL}${p}</loc></url>`).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;
}

export function writeBlogPages(root: string, outDir: string) {
  const posts = readPosts(root);
  const write = (file: string, content: string) => {
    const target = path.join(outDir, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content, "utf-8");
  };

  const paths = [...PAGES];
  if (posts.length > 0) {
    const feedLink =
      '<link rel="alternate" type="application/rss+xml" title="Casper Hildebrand" href="/rss.xml" />';
    const template = fs
      .readFileSync(path.join(outDir, "index.html"), "utf-8")
      .replace("</head>", `    ${feedLink}\n  </head>`);
    write("index.html", template);

    write(
      "blog.html",
      pageHtml(template, {
        title: "Blog of Casper Hildebrand",
        description: "What I learn while building software, in English and Dutch.",
        path: BLOG_PATH,
        type: "website",
        noscript: posts
          .map((post) => `<a href="${postPath(post.slug)}">${escape(post.en.title)}</a>`)
          .join("<br />"),
      })
    );
    for (const post of posts) {
      write(
        `blog/${post.slug}.html`,
        pageHtml(template, {
          title: post.en.title,
          description: post.en.summary,
          path: postPath(post.slug),
          type: "article",
          noscript: `${escape(post.en.title)}. ${escape(post.en.summary)} This page needs JavaScript to show the full post.`,
        })
      );
    }
    write("rss.xml", feed("en", posts));
    write("rss.nl.xml", feed("nl", posts));
    paths.push(BLOG_PATH, ...posts.map((post) => postPath(post.slug)));
  }
  write("sitemap.xml", sitemap(paths));
}

/**
 * Lets the site import only the front matter of a post, as
 * `/content/blog/<slug>/en.mdx?meta`, so the list of posts does not pull every
 * post body into the main bundle.
 */
export function blogMeta(): Plugin {
  // A virtual module of its own, so the MDX compiler never sees these imports.
  const PREFIX = "\0blog-meta:";
  let root = process.cwd();
  return {
    name: "blog-meta",
    enforce: "pre",
    configResolved(config) {
      root = config.root;
    },
    resolveId(source, importer) {
      if (!source.endsWith(".mdx?meta")) return null;
      const file = source.slice(0, -"?meta".length);
      if (file.startsWith(".") && importer) return PREFIX + path.resolve(path.dirname(importer), file);
      return PREFIX + (file.startsWith(root) ? file : path.join(root, file));
    },
    load(id) {
      if (!id.startsWith(PREFIX)) return null;
      const source = fs.readFileSync(id.slice(PREFIX.length), "utf-8");
      return `export const frontmatter = ${JSON.stringify(frontMatter(source) ?? null)};`;
    },
  };
}

/** The Vite plugin that runs writeBlogPages after a production build. */
export function blogPages(): Plugin {
  let root = process.cwd();
  let outDir = "dist";
  return {
    name: "blog-pages",
    apply: "build",
    configResolved(config) {
      root = config.root;
      outDir = path.resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      writeBlogPages(root, outDir);
    },
  };
}
