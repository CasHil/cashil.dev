// What the blog knows about a post before its body loads: the front matter at
// the top of each MDX file. Every post is a folder under content/blog with an
// English and a Dutch file, en.mdx and nl.mdx. This file has no browser or
// Vite code, so the build (scripts/blog-pages.ts) checks posts the same way.

export const LANGUAGES = ["en", "nl"] as const;
export type PostLanguage = (typeof LANGUAGES)[number];

/** The front matter of one language of a post. */
export interface PostMeta {
  title: string;
  summary: string;
  /** The day the post goes out, as YYYY-MM-DD. */
  date: string;
  /** A draft only shows up in development. */
  draft?: boolean;
}

export interface Post {
  slug: string;
  date: string;
  draft: boolean;
  en: PostMeta;
  nl: PostMeta;
}

const FILE = /\/content\/blog\/([a-z0-9]+(?:-[a-z0-9]+)*)\/(en|nl)\.mdx$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** A YAML date is read as a Date; the blog keeps it as text. */
function dateText(value: unknown) {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return typeof value === "string" ? value : "";
}

function check(file: string, meta: Partial<PostMeta> | undefined): PostMeta {
  const date = dateText(meta?.date);
  if (!meta || typeof meta.title !== "string" || !meta.title.trim()) {
    throw new Error(`${file}: the front matter needs a title`);
  }
  if (typeof meta.summary !== "string" || !meta.summary.trim()) {
    throw new Error(`${file}: the front matter needs a summary`);
  }
  if (!DATE.test(date)) throw new Error(`${file}: the date must look like 2026-12-31`);
  return { title: meta.title.trim(), summary: meta.summary.trim(), date, draft: meta.draft === true };
}

/**
 * Turns the front matter of every MDX file, keyed by path, into posts, newest
 * first. Throws when a post lacks a language or the two languages disagree on
 * the date or on being a draft: the site has every text in both languages.
 */
export function collectPosts(
  files: Record<string, Partial<PostMeta> | undefined>,
  includeDrafts: boolean
): Post[] {
  const bySlug = new Map<string, Partial<Record<PostLanguage, PostMeta>>>();
  for (const [file, meta] of Object.entries(files)) {
    const match = file.replace(/\\/g, "/").match(FILE);
    if (!match) throw new Error(`${file}: posts live in content/blog/<slug>/en.mdx and nl.mdx`);
    const [, slug, language] = match;
    const entry = bySlug.get(slug) ?? {};
    entry[language as PostLanguage] = check(file, meta);
    bySlug.set(slug, entry);
  }

  const posts: Post[] = [];
  for (const [slug, { en, nl }] of bySlug) {
    if (!en || !nl) throw new Error(`content/blog/${slug}: the post needs both en.mdx and nl.mdx`);
    if (en.date !== nl.date) throw new Error(`content/blog/${slug}: en and nl have different dates`);
    if (en.draft !== nl.draft) throw new Error(`content/blog/${slug}: en and nl disagree on draft`);
    const draft = en.draft === true;
    if (draft && !includeDrafts) continue;
    posts.push({ slug, date: en.date, draft, en, nl });
  }
  return posts.sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));
}

export const BLOG_PATH = "/blog";

export const postPath = (slug: string) => `${BLOG_PATH}/${slug}`;

/** The slug in a post's address, or null. "/blog/my-post/" is "my-post". */
export function slugOf(pathname: string) {
  const match = pathname.toLowerCase().replace(/\/+$/, "").match(/^\/blog\/([a-z0-9-]+)$/);
  return match ? match[1] : null;
}
