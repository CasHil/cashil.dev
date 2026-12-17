import { useLanguage } from "../../context/LanguageContext";
import { BLOG_URL, LESSONS_URL } from "../common/links";

/**
 * A quiet strip above the header with Casper's other sites: the blog and his
 * computer science lessons. It is labelled and every link carries an arrow,
 * so nobody takes them for pages of this site (NN/g on utility navigation,
 * USWDS external link indicator). It scrolls away; the header stays.
 */
export default function OtherSites() {
  const { t } = useLanguage();
  const sites = [
    { href: BLOG_URL, label: t.nav.blog },
    { href: LESSONS_URL, label: t.nav.lessons },
  ];

  return (
    <div className="w-full bg-track print:hidden">
      <div className="max-w-2xl sm:max-w-3xl lg:max-w-5xl xl:max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 flex items-center justify-end gap-x-1 sm:gap-x-3 text-sm">
        <span className="sr-only min-[420px]:not-sr-only text-text-muted mr-1 whitespace-nowrap">{t.nav.otherSites}</span>
        {sites.map((site) => (
          <a
            key={site.href}
            href={site.href}
            data-external-link
            aria-label={`${site.label} ${t.nav.otherSite}`}
            className="inline-flex items-center gap-1 min-h-[44px] px-2 whitespace-nowrap font-semibold text-text-secondary hover:text-text-primary transition-colors rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            {site.label}
            <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5} aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M7 17L17 7M8 7h9v9" />
            </svg>
          </a>
        ))}
      </div>
    </div>
  );
}
