import { collectPosts, slugOf } from "./meta";

const meta = (overrides = {}) => ({
  title: "A title",
  summary: "A summary.",
  date: "2026-12-10",
  ...overrides,
});

describe("blog posts", () => {
  test("a post needs both languages", () => {
    expect(() => collectPosts({ "/content/blog/one/en.mdx": meta() }, false)).toThrow(/both/);
  });

  test("both languages share the date and the draft flag", () => {
    expect(() =>
      collectPosts(
        {
          "/content/blog/one/en.mdx": meta(),
          "/content/blog/one/nl.mdx": meta({ date: "2026-12-11" }),
        },
        false
      )
    ).toThrow(/dates/);
    expect(() =>
      collectPosts(
        {
          "/content/blog/one/en.mdx": meta({ draft: true }),
          "/content/blog/one/nl.mdx": meta(),
        },
        false
      )
    ).toThrow(/draft/);
  });

  test("front matter needs a title, a summary and a real date", () => {
    const files = (en: object) => ({
      "/content/blog/one/en.mdx": meta(en),
      "/content/blog/one/nl.mdx": meta(),
    });
    expect(() => collectPosts(files({ title: "" }), false)).toThrow(/title/);
    expect(() => collectPosts(files({ summary: undefined }), false)).toThrow(/summary/);
    expect(() => collectPosts(files({ date: "10 December" }), false)).toThrow(/date/);
  });

  test("drafts stay out unless asked for, and the newest post comes first", () => {
    const files = {
      "/content/blog/old/en.mdx": meta({ date: "2026-01-01" }),
      "/content/blog/old/nl.mdx": meta({ date: "2026-01-01" }),
      "/content/blog/new/en.mdx": meta({ date: "2026-06-01" }),
      "/content/blog/new/nl.mdx": meta({ date: "2026-06-01" }),
      "/content/blog/draft/en.mdx": meta({ draft: true }),
      "/content/blog/draft/nl.mdx": meta({ draft: true }),
    };
    expect(collectPosts(files, false).map((post) => post.slug)).toEqual(["new", "old"]);
    expect(collectPosts(files, true).map((post) => post.slug)).toEqual(["draft", "new", "old"]);
  });

  test("a YAML date is kept as text", () => {
    const date = new Date("2026-12-10T00:00:00Z");
    const [post] = collectPosts(
      { "/content/blog/one/en.mdx": meta({ date }), "/content/blog/one/nl.mdx": meta({ date }) },
      false
    );
    expect(post.date).toBe("2026-12-10");
  });

  test("an address names a post only directly under /blog", () => {
    expect(slugOf("/blog/my-post/")).toBe("my-post");
    expect(slugOf("/blog")).toBeNull();
    expect(slugOf("/blog/a/b")).toBeNull();
  });
});
