import { useLanguage } from "../../context/LanguageContext";
import { Link } from "../../platform/router";
import { BLOG_URL, LESSONS_URL, OLAF_URL, secondaryButton, textLink } from "../common/links";

interface HighlightItem {
  title: string;
  text: string;
  button: string;
  href: string;
  hrefLang: string;
  slide: string;
  visual: string;
  turn: string;
}

function Highlight({ item }: { item: HighlightItem }) {
  const { t } = useLanguage();
  return (
    <div className="flex flex-col">
      <a
        href={item.href}
        hrefLang={item.hrefLang}
        tabIndex={-1}
        aria-hidden="true"
        className="group"
      >
        <div className="relative w-full aspect-video overflow-hidden rounded-3xl bg-track border border-border-subtle group-hover:border-text-primary/40 transition-colors">
          <img src={item.slide} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
          <div
            className={`swap-picture ${item.turn} ${item.visual} absolute inset-0 bg-cover bg-center`}
          />
        </div>
      </a>
      <h3 className="mt-5 font-display text-xl sm:text-2xl font-extrabold text-text-primary">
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
  );
}

export default function Highlights() {
  const { t } = useLanguage();
  const items = [
    {
      ...t.intro.highlights.blog,
      href: BLOG_URL,
      slide: "/images/highlights/blog-slide.webp",
      visual: "bg-[url(/images/highlights/blog-visual.webp)] dark:bg-[url(/images/highlights/blog-visual-dark.webp)]",
      turn: "",
      hrefLang: "en",
    },
    {
      ...t.intro.highlights.lessons,
      href: LESSONS_URL,
      slide: "/images/highlights/lessons-slide.webp",
      visual: "bg-[url(/images/highlights/lessons-visual.webp)] dark:bg-[url(/images/highlights/lessons-visual-dark.webp)]",
      turn: "swap-picture-late",
      hrefLang: "nl",
    },
    {
      ...t.intro.highlights.olafRs,
      href: OLAF_URL,
      slide: "/images/highlights/olaf-slide.webp",
      visual: "bg-[url(/images/highlights/olaf-visual.webp)]",
      turn: "swap-picture-later",
      hrefLang: "en",
    },
    {
      ...t.intro.highlights.fractals,
      href: "https://fractals.cashil.dev",
      slide: "/images/highlights/fractals-slide.webp",
      visual: "bg-[url(/images/highlights/fractals-visual.webp)]",
      turn: "swap-picture-latest",
      hrefLang: "en",
    },
  ];

  return (
    <section aria-labelledby="highlights-heading" className="space-y-6">
      <h2
        id="highlights-heading"
        className="font-display text-3xl sm:text-4xl font-extrabold text-text-primary"
      >
        {t.intro.highlightsHeading}
      </h2>

      <div className="grid gap-10 sm:grid-cols-2 sm:gap-8">
        {items.map((item) => (
          <Highlight key={item.href} item={item} />
        ))}
      </div>

      <Link to="/projects" className={`${textLink} text-base inline-flex items-center min-h-[44px]`}>
        {t.intro.projectsLink}
      </Link>
    </section>
  );
}
