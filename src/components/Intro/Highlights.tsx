import { useLanguage } from "../../context/LanguageContext";
import { BLOG_URL, LESSONS_URL, secondaryButton } from "../common/links";

/**
 * His other sites, side by side, after the story: a picture from the site's
 * own slides (a dark slide, then a figure from the same deck; see .swap-picture),
 * a heading, one line and one outline button that leaves this site. Like the
 * highlights on tikkie.me, without a box around them.
 */
export default function Highlights() {
  const { t } = useLanguage();
  const items = [
    {
      ...t.intro.highlights.blog,
      href: BLOG_URL,
      slide: "/images/highlights/blog-slide.jpg",
      visual: "/images/highlights/blog-visual.jpg",
      hrefLang: "en",
    },
    {
      ...t.intro.highlights.lessons,
      href: LESSONS_URL,
      slide: "/images/highlights/lessons-slide.jpg",
      visual: "/images/highlights/lessons-visual.jpg",
      hrefLang: "nl",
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
        {items.map((item, index) => (
          <div key={item.href} className="flex flex-col">
            {/* The picture goes where the button goes, as on tikkie.me. It stays out of the tab
                order and away from screen readers, so both stop once, on the button. */}
            <a
              href={item.href}
              hrefLang={item.hrefLang}
              tabIndex={-1}
              aria-hidden="true"
              className="group"
            >
              <div className="relative w-full aspect-video overflow-hidden rounded-3xl bg-track border border-border-subtle group-hover:border-text-primary/40 transition-colors">
                <img src={item.slide} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
                <img
                  src={item.visual}
                  alt=""
                  loading="lazy"
                  className={`swap-picture ${index === 1 ? "swap-picture-late" : ""} absolute inset-0 h-full w-full object-cover`}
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
        ))}
      </div>
    </section>
  );
}
