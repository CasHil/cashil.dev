import { ComponentType, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import type { MDXProps } from "mdx/types";
import { useLanguage } from "../../context/LanguageContext";
import { Post } from "../../blog/meta";
import { loadPost } from "../../blog/posts";
import ContactCta from "../common/ContactCta";
import PageHeader from "../common/PageHeader";
import { pageStack, primaryButton } from "../common/links";
import { postComponents } from "./components";
import { formatDate } from "./date";

interface Heading {
  id: string;
  text: string;
}

/**
 * One post, in the language of the site. The body loads on its own, so a
 * post's figures and interactive parts never weigh on the other pages.
 */
export default function BlogPost({ post }: { post: Post }) {
  const { t, language } = useLanguage();
  const meta = post[language];
  const [Body, setBody] = useState<{ component: ComponentType<MDXProps> } | null>(null);
  const [headings, setHeadings] = useState<Heading[]>([]);
  const article = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let current = true;
    setBody(null);
    loadPost(post.slug, language).then((component) => {
      if (current) setBody({ component });
    });
    return () => {
      current = false;
    };
  }, [post.slug, language]);

  // The contents come from the post's own h2 headings, once it has rendered.
  useEffect(() => {
    const found = [...(article.current?.querySelectorAll<HTMLHeadingElement>(":scope > h2[id]") ?? [])];
    setHeadings(found.map((h) => ({ id: h.id, text: h.textContent ?? "" })));
  }, [Body]);

  return (
    <div className={pageStack}>
      <PageHeader
        title={meta.title}
        intro={meta.summary}
        actions={
          <Link to="/blog" className={primaryButton}>
            {t.blog.allPosts}
          </Link>
        }
      />
      <div className="post-layout">
        <article className="post" lang={language} aria-busy={!Body}>
          <p className="post-date">
            {t.blog.published}{" "}
            <time dateTime={post.date}>{formatDate(post.date, language)}</time>
          </p>
          <div ref={article} className="post-body">
            {Body && <Body.component components={postComponents} />}
          </div>
        </article>
        {headings.length > 1 && (
          <nav aria-label={t.blog.contents} className="post-contents">
            <p className="font-semibold text-text-primary">{t.blog.contents}</p>
            <ol role="list" className="mt-3 space-y-1">
              {headings.map((heading) => (
                <li key={heading.id}>
                  <a href={`#${heading.id}`} className="post-contents-link">
                    {heading.text}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        )}
      </div>
      <ContactCta />
    </div>
  );
}
