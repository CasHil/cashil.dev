import { Link } from "react-router-dom";
import { useLanguage } from "../../context/LanguageContext";
import { posts } from "../../blog/posts";
import { postPath } from "../../blog/meta";
import ContactCta from "../common/ContactCta";
import PageHeader from "../common/PageHeader";
import { pageStack, primaryButton } from "../common/links";
import { formatDate } from "./date";

/** The list of posts, newest first. No cards: a hairline between posts. */
export default function Blog() {
  const { t, language } = useLanguage();

  return (
    <div className={pageStack}>
      <PageHeader
        title={t.blog.title}
        intro={t.blog.intro}
        actions={
          <a href={language === "nl" ? "/rss.nl.xml" : "/rss.xml"} className={primaryButton}>
            {t.blog.rss}
          </a>
        }
      />
      <ol role="list" className="max-w-[60ch] divide-y divide-border-subtle">
        {posts.map((post) => {
          const meta = post[language];
          return (
            <li key={post.slug} className="py-6 first:pt-0">
              <time dateTime={post.date} className="text-sm text-text-muted">
                {formatDate(post.date, language)}
              </time>
              <h2 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold leading-tight text-text-primary">
                <Link
                  to={postPath(post.slug)}
                  className="rounded-sm underline decoration-transparent decoration-2 underline-offset-4 hover:decoration-accent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                >
                  {meta.title}
                </Link>
              </h2>
              <p className="mt-2 text-lg leading-relaxed text-text-secondary">{meta.summary}</p>
            </li>
          );
        })}
      </ol>
      <ContactCta />
    </div>
  );
}
