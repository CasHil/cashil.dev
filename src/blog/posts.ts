import type { ComponentType } from "react";
import type { MDXProps } from "mdx/types";
import { PostLanguage, PostMeta, collectPosts, slugOf } from "./meta";

// The front matter of every post is in the main bundle, so the list and the
// navigation know the posts at once. A post's body, with its figures and
// interactive parts, loads only when someone opens it.
const fronts = Object.fromEntries(
  Object.entries(
    import.meta.glob<PostMeta>("/content/blog/*/*.mdx", {
      eager: true,
      query: "?meta",
      import: "frontmatter",
    })
  ).map(([file, meta]) => [file.replace(/\?meta$/, ""), meta])
);
const bodies = import.meta.glob<{ default: ComponentType<MDXProps> }>("/content/blog/*/*.mdx");

/** Published posts, newest first. Drafts join them in development. */
export const posts = collectPosts(fronts, import.meta.env.DEV);

/** The post at an address, or undefined. */
export function postAt(pathname: string) {
  const slug = slugOf(pathname);
  return slug ? posts.find((post) => post.slug === slug) : undefined;
}

export async function loadPost(slug: string, language: PostLanguage) {
  const load = bodies[`/content/blog/${slug}/${language}.mdx`];
  if (!load) throw new Error(`No ${language} body for the post ${slug}`);
  return (await load()).default;
}
