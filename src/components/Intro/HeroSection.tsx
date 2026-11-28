import { useLanguage } from "../../context/LanguageContext";
import Marked from "../common/Marked";
import { EMAIL, cvPdf, primaryButton, secondaryButton } from "../common/links";

export default function HeroSection() {
  const { t, language } = useLanguage();
  const pdf = cvPdf(language);

  return (
    <section aria-labelledby="hero-title" className="space-y-10 sm:space-y-12">
      <div className="bg-ink rounded-[2rem] sm:rounded-[2.5rem] px-6 py-8 sm:p-10 lg:p-12 grid gap-6 lg:gap-12 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
        <div>
          <h1
            id="hero-title"
            className="font-display font-extrabold text-4xl sm:text-6xl leading-[1.04] text-on-ink max-w-[17ch]"
          >
            <Marked text={t.intro.heroTitle} />
          </h1>

          <p className="mt-5 text-lg sm:text-xl leading-snug text-on-ink/80 max-w-[36ch]">
            {t.intro.heroFacts}
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-2 sm:gap-3">
            <a href={`mailto:${EMAIL}`} className={primaryButton}>
              {t.intro.emailCta}
            </a>
            <a href={pdf.url} download={pdf.fileName} className={secondaryButton}>
              {t.intro.cvCta}
            </a>
          </div>
        </div>

        {/* The frame tilts, the photo inside it stays level, so it is not resampled. */}
        <div className="order-first lg:order-none h-24 w-24 sm:h-32 sm:w-32 lg:h-44 lg:w-44 rounded-[28%] overflow-hidden rotate-3 ring-4 ring-accent">
          <img
            src="/images/profile.jpg"
            alt="Casper Hildebrand"
            width={400}
            height={400}
            className="h-full w-full object-cover -rotate-3 scale-[1.06]"
          />
        </div>
      </div>

      <div className="space-y-5 text-text-secondary max-w-[58ch]">
        {t.intro.story.map((paragraph) => (
          <p key={paragraph} className="text-lg sm:text-xl leading-relaxed">
            <Marked text={paragraph} />
          </p>
        ))}
      </div>
    </section>
  );
}
