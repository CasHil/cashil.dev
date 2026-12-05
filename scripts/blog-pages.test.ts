import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { frontMatter, writeBlogPages } from "./blog-pages";

const TEMPLATE = `<html><head><title>Home</title>
<meta name="description" content="Home page" />
<link rel="canonical" href="https://cashil.dev/" />
<meta property="og:type" content="profile" />
<meta property="og:title" content="Home" />
<meta property="og:description" content="Home page" />
<meta property="og:url" content="https://cashil.dev/" />
</head><body><noscript>Needs JavaScript.</noscript><div id="root"></div></body></html>`;

function site(posts: Record<string, string>) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "blog-"));
  const out = path.join(root, "dist");
  fs.mkdirSync(out);
  fs.writeFileSync(path.join(out, "index.html"), TEMPLATE);
  for (const [file, source] of Object.entries(posts)) {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), source);
  }
  return { root, out, read: (file: string) => fs.readFileSync(path.join(out, file), "utf-8") };
}

const post = (title: string, extra = "") =>
  `---\ntitle: ${title}\nsummary: About "${title}" & more.\ndate: 2026-12-10\n${extra}---\n\nBody.\n`;

describe("the blog build step", () => {
  test("reads the front matter at the top of a post", () => {
    expect(frontMatter(post("A title"))).toMatchObject({ title: "A title" });
    expect(frontMatter("No front matter")).toBeUndefined();
  });

  test("without published posts it only writes the sitemap", () => {
    const { root, out, read } = site({
      "content/blog/draft/en.mdx": post("Draft", "draft: true\n"),
      "content/blog/draft/nl.mdx": post("Concept", "draft: true\n"),
    });
    writeBlogPages(root, out);
    expect(fs.existsSync(path.join(out, "blog.html"))).toBe(false);
    expect(fs.existsSync(path.join(out, "rss.xml"))).toBe(false);
    expect(read("sitemap.xml")).not.toContain("/blog");
  });

  test("a post gets its own page, feed entries in both languages and a sitemap line", () => {
    const { root, out, read } = site({
      "content/blog/first/en.mdx": post("First post"),
      "content/blog/first/nl.mdx": post("Eerste post"),
    });
    writeBlogPages(root, out);
    const page = read("blog/first.html");
    expect(page).toContain("<title>First post</title>");
    expect(page).toContain('<link rel="canonical" href="https://cashil.dev/blog/first"');
    expect(page).toContain('og:type" content="article"');
    expect(page).toContain("About &quot;First post&quot; &amp; more.");
    expect(read("blog.html")).toContain('href="/blog/first"');
    expect(read("rss.xml")).toContain("<title>First post</title>");
    expect(read("rss.nl.xml")).toContain("<title>Eerste post</title>");
    expect(read("index.html")).toContain('type="application/rss+xml"');
    expect(read("sitemap.xml")).toContain("https://cashil.dev/blog/first</loc>");
  });
});
