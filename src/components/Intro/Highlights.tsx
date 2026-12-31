import { useLanguage } from "../../context/LanguageContext";
import type { TranslationDictionary } from "../../i18n/translations";
import { Link } from "../../platform/router";
import { BLOG_URL, DOUBLETAKE_URL, LESSONS_URL, OLAF_URL, secondaryButton, textLink } from "../common/links";

interface HighlightItem {
  title: string;
  text: string;
  button: string;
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

function Highlight({ item }: { item: HighlightItem }) {
  const { t } = useLanguage();
  const lead = "clip" in item.show;
  return (
    <div className={lead ? "grid gap-5 sm:col-span-2 sm:grid-cols-2 sm:gap-8 sm:items-center" : "flex flex-col gap-5"}>
      <a
        href={item.href}
        hrefLang={item.hrefLang}
        tabIndex={-1}
        aria-hidden="true"
        className="group"
      >
        <div
          className={`overflow-hidden bg-track border border-border-subtle group-hover:border-text-primary/40 transition-colors ${lead ? "rounded-2xl sm:rounded-3xl" : "rounded-3xl"}`}
        >
          {"clip" in item.show ? <Demo {...item.show} /> : <Pictures {...item.show} />}
        </div>
      </a>
      <div className="flex flex-col">
        <h3 className="font-display text-xl sm:text-2xl font-extrabold text-text-primary">
          {item.title}
        </h3>
        <p className="mt-2 text-lg leading-relaxed text-text-secondary max-w-[40ch]">{item.text}</p>
        <a
          href={item.href}
          hrefLang={item.hrefLang}
          data-external-link
          aria-label={`${item.button} ${t.nav.otherSite}`}
          className={`${secondaryButton} mt-5 self-start gap-1.5`}
        >
          {item.button}
          <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5} aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M7 17L17 7M8 7h9v9" />
          </svg>
        </a>
      </div>
    </div>
  );
}

export function highlightItems(t: TranslationDictionary): HighlightItem[] {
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
    {
      ...t.intro.highlights.fractals,
      href: "https://fractals.cashil.dev",
      hrefLang: "en",
      show: {
        slide: "/images/highlights/fractals-slide.webp",
        visual: "bg-[url(/images/highlights/fractals-visual.webp)]",
        turn: "swap-picture-latest",
      },
    },
  ];
}

export default function Highlights() {
  const { t } = useLanguage();

  return (
    <section aria-labelledby="highlights-heading" className="space-y-6">
      <h2
        id="highlights-heading"
        className="font-display text-3xl sm:text-4xl font-extrabold text-text-primary"
      >
        {t.intro.highlightsHeading}
      </h2>

      <div className="grid gap-10 sm:grid-cols-2 sm:gap-8">
        {highlightItems(t).map((item) => (
          <Highlight key={item.href} item={item} />
        ))}
      </div>

      <Link to="/projects" className={`${textLink} text-base inline-flex items-center min-h-[44px]`}>
        {t.intro.projectsLink}
      </Link>
    </section>
  );
}
