import { useLanguage } from "../../context/LanguageContext";
import type { TranslationDictionary } from "../../i18n/translations";
import { Link } from "../../platform/router";
import BillScreen from "../common/BillScreen";
import { BLOG_URL, DOUBLETAKE_URL, LESSONS_URL, OLAF_URL, sectionTitle, textLink, whiteBand } from "../common/links";

interface HighlightItem {
  title: string;
  text: string;
  href: string;
  hrefLang: string;
  picture?: string;
}

function Arrow() {
  return (
    <svg
      className="ml-[0.2em] inline-block h-[0.55em] w-[0.55em] align-[0.06em] transition-transform group-hover:translate-x-1 group-hover:-translate-y-1"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={3}
      aria-hidden="true"
    >
      <path strokeLinecap="square" d="M6 18L18 6M8 6h10v10" />
    </svg>
  );
}

function Highlight({ item }: { item: HighlightItem }) {
  const { t } = useLanguage();
  return (
    <li className="group relative grid gap-4 py-7 lg:grid-cols-[minmax(0,7fr)_minmax(0,6fr)] lg:gap-14 lg:py-9">
      <div className="contents lg:block">
        <h3 className="font-display text-[clamp(1.75rem,9.2vw,3rem)] lg:text-[3.9rem] leading-none font-extrabold tracking-[-0.022em] text-text-primary">
          <a
            href={item.href}
            hrefLang={item.hrefLang}
            aria-label={`${item.title} ${t.nav.otherSite}`}
            data-external-link
            className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-brand"
          >
            {item.title}
            <Arrow />
          </a>
        </h3>
        <p className="order-last text-lg lg:mt-5 lg:text-xl leading-normal text-text-secondary max-w-[40ch]">{item.text}</p>
      </div>
      {item.picture === undefined ? (
        <div className="grid gap-6 self-start">
          <BillScreen moment="before" label={t.intro.before} />
          <BillScreen moment="after" label={t.intro.after} />
        </div>
      ) : (
        <img
          src={item.picture}
          alt=""
          loading="lazy"
          width={1180}
          height={664}
          className="block h-auto w-full self-start border border-border-subtle"
        />
      )}
    </li>
  );
}

function highlightItems(t: TranslationDictionary): HighlightItem[] {
  return [
    {
      ...t.intro.highlights.doubletake,
      href: DOUBLETAKE_URL,
      hrefLang: "en",
    },
    {
      ...t.intro.highlights.blog,
      href: BLOG_URL,
      hrefLang: "en",
      picture: "/images/highlights/blog-visual.webp",
    },
    {
      ...t.intro.highlights.lessons,
      href: LESSONS_URL,
      hrefLang: "nl",
      picture: "/images/highlights/lessons-visual.webp",
    },
    {
      ...t.intro.highlights.olafRs,
      href: OLAF_URL,
      hrefLang: "en",
      picture: "/images/highlights/olaf-visual.webp",
    },
  ];
}

export default function Highlights() {
  const { t } = useLanguage();

  return (
    <section aria-labelledby="highlights-heading" className={`${whiteBand} !mt-0 space-y-5`}>
      <h2 id="highlights-heading" className={sectionTitle}>
        {t.intro.highlightsHeading}
      </h2>

      <ul className="border-y-2 border-text-primary divide-y-2 divide-text-primary">
        {highlightItems(t).map((item) => (
          <Highlight key={item.href} item={item} />
        ))}
      </ul>

      <Link to="/projects" className={`${textLink} text-base inline-flex items-center min-h-[44px]`}>
        {t.intro.projectsLink}
      </Link>
    </section>
  );
}
