# Blog posts

Every post is a folder in this directory, named after its address. The folder `content/blog/linting-my-portfolio` becomes `https://cashil.dev/blog/linting-my-portfolio`.

## Files

```text
content/blog/linting-my-portfolio/
  en.mdx         the English post
  nl.mdx         the Dutch post
  Simulation.tsx optional: an interactive part both versions use
```

Both languages are required. The build fails when one is missing, or when the two disagree on the date or on being a draft.

## Front matter

Each file starts with:

```yaml
---
title: Linting my own portfolio for AI tells
summary: I wrote Vale rules and tests that fail the build when copy sounds like AI.
date: 2026-12-10
draft: true
---
```

The summary is the line under the title, the description in search results and the preview text on LinkedIn. Keep it to one sentence.

A draft shows up in `pnpm start` and nowhere else. Remove `draft: true` from both files to publish. The Blog link joins the navigation once there is one published post.

## Writing

Posts are [MDX](https://mdxjs.com): Markdown that can hold React components. Plain Markdown works as usual, including tables and footnotes (`[^1]`), which are the place for sources. Code blocks are coloured at build time.

Two components are always available:

```mdx
<Figure caption="Every rule that fired on the first audit." width="wide">
  <img src="/images/blog/linting-my-portfolio/audit.png" alt="A bar chart of rule hits" />
</Figure>

<PullQuote cite="Vale, on my first draft">Avoid 'delve'.</PullQuote>
```

`width="wide"` lets a figure use the full width of the page; leave it out to stay in the reading column.

For an interactive part, write a component in the post's folder and import it in both files, passing the labels as props so each language has its own text:

```mdx
import Simulation from "./Simulation";

<Figure caption="Drag the slider to add rules.">
  <Simulation label="Rules" />
</Figure>
```

Put images in `public/images/blog/<slug>/`. Every image needs alt text.

## Before you publish

1. `pnpm run lint:prose` lints both files: English with the Tropes rules, Dutch with CasperNL.
2. `pnpm run check` and `pnpm run build`.
3. Look at the post in both languages, on a phone and on a desktop, in light and dark.
