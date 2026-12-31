import { useLanguage } from "../../context/LanguageContext";
import type { TranslationDictionary } from "../../i18n/translations";
import { Link } from "../../platform/router";
import { BLOG_URL, DOUBLETAKE_URL, LESSONS_URL, OLAF_URL, sectionTitle, textLink, whiteBand } from "../common/links";

interface HighlightItem {
  title: string;
  text: string;
  href: string;
  hrefLang: string;
  show: SwappingPictures | MovingDemo;
}

interface SwappingPictures {
  slide: string;
  visual: string;
  turn: string;
}

interface MovingDemo {
  clip: string;
  still: string;
}

function Demo({ clip, still }: MovingDemo) {
  return (
    <picture>
      <source media="(prefers-reduced-motion: reduce)" srcSet={still} />
      <img src={clip} alt="" loading="lazy" width={1024} height={508} className="block w-full h-auto" />
    </picture>
  );
}

function Pictures({ slide, visual, turn }: SwappingPictures) {
  return (
    <div className="relative w-full aspect-video">
      <img src={slide} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
      <div className={`swap-picture ${turn} ${visual} absolute inset-0 bg-cover bg-center`} />
    </div>
  );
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
    <li className="group relative grid gap-4 py-5 lg:grid-cols-[7fr_5fr] lg:gap-8 lg:py-6">
      <div className="contents lg:flex lg:flex-col lg:justify-between">
        <h3 className="font-display text-[clamp(1.75rem,9.2vw,3rem)] lg:text-[4rem] leading-none font-extrabold tracking-[-0.022em] text-text-primary">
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
        <p className="order-last text-lg leading-normal text-text-secondary max-w-[40ch]">{item.text}</p>
      </div>
      <div className="self-start overflow-hidden rounded-lg shadow-lift">
        {"clip" in item.show ? <Demo {...item.show} /> : <Pictures {...item.show} />}
      </div>
    </li>
  );
}

function highlightItems(t: TranslationDictionary): HighlightItem[] {
  return [
    {
      ...t.intro.highlights.doubletake,
      href: DOUBLETAKE_URL,
      hrefLang: "en",
      show: { clip: "/images/highlights/doubletake-clip.webp", still: "/images/highlights/doubletake-still.webp" },
    },
    {
      ...t.intro.highlights.blog,
      href: BLOG_URL,
      hrefLang: "en",
      show: {
        slide: "/images/highlights/blog-slide.webp",
        visual: "bg-[url(/images/highlights/blog-visual.webp)] dark:bg-[url(/images/highlights/blog-visual-dark.webp)]",
        turn: "",
      },
    },
    {
      ...t.intro.highlights.lessons,
      href: LESSONS_URL,
      hrefLang: "nl",
      show: {
        slide: "/images/highlights/lessons-slide.webp",
        visual: "bg-[url(/images/highlights/lessons-visual.webp)] dark:bg-[url(/images/highlights/lessons-visual-dark.webp)]",
        turn: "swap-picture-late",
      },
    },
    {
      ...t.intro.highlights.olafRs,
      href: OLAF_URL,
      hrefLang: "en",
      show: {
        slide: "/images/highlights/olaf-slide.webp",
        visual: "bg-[url(/images/highlights/olaf-visual.webp)]",
        turn: "swap-picture-later",
      },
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
