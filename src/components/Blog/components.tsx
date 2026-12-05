import { ReactNode } from "react";
import { Link } from "react-router-dom";
import type { MDXComponents } from "mdx/types";

// The building blocks a post can use in its MDX besides plain Markdown. Each
// post can also import its own interactive parts from its folder, such as
// content/blog/<slug>/Simulation.tsx, and use them in both en.mdx and nl.mdx.

interface FigureProps {
  children: ReactNode;
  caption?: ReactNode;
  /** "text" stays in the reading column; "wide" uses the width of the page. */
  width?: "text" | "wide";
}

/** A diagram, picture or interactive part, with an optional caption. */
export function Figure({ children, caption, width = "text" }: FigureProps) {
  return (
    <figure className={`post-figure ${width === "wide" ? "post-wide" : ""}`}>
      <div className="post-figure-body">{children}</div>
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}

interface PullQuoteProps {
  children: ReactNode;
  /** Who said it, when it is a quote of someone else. */
  cite?: ReactNode;
}

/** One line worth reading twice, set large. */
export function PullQuote({ children, cite }: PullQuoteProps) {
  return (
    <figure className="post-pullquote">
      <blockquote>{children}</blockquote>
      {cite && <figcaption>{cite}</figcaption>}
    </figure>
  );
}

/** Internal links move within the site, external ones open as usual. */
function PostLink({ href = "", children, ...rest }: React.AnchorHTMLAttributes<HTMLAnchorElement>) {
  if (href.startsWith("/") && !href.startsWith("//")) {
    return (
      <Link to={href} {...rest}>
        {children}
      </Link>
    );
  }
  return (
    <a href={href} {...rest}>
      {children}
    </a>
  );
}

export const postComponents: MDXComponents = {
  a: PostLink,
  Figure,
  PullQuote,
};
