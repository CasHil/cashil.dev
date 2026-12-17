import { useLanguage } from "../../context/LanguageContext";
import Marked from "../common/Marked";
import {
  EMAIL,
  actionRow,
  cvPdf,
  pageLead,
  pageStack,
  pageTitle,
  primaryButton,
  secondaryButton,
} from "../common/links";

export default function HeroSection() {
  const { t, language } = useLanguage();
  const pdf = cvPdf(language);

  return (
    <section aria-labelledby="hero-title" className={pageStack}>
      {/* Type on the page, no box: the headline is big enough to carry the opening on its own.
          The photo lines up with the top of the headline, so it anchors the opening instead of floating beside it. */}
      <div className="grid gap-6 lg:gap-12 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start pt-2 sm:pt-6">
        <div>
          <h1 id="hero-title" className={`${pageTitle} max-w-[17ch]`}>
            <Marked text={t.intro.heroTitle} />
          </h1>

          <p className={`mt-5 ${pageLead} max-w-[36ch]`}>{t.intro.heroFacts}</p>

          <div className={`mt-6 ${actionRow}`}>
            <a href={`mailto:${EMAIL}`} className={primaryButton}>
              {t.contact.emailBtn}
            </a>
            <a href={pdf.url} download={pdf.fileName} className={secondaryButton}>
              {t.contact.cvBtn}
            </a>
          </div>
        </div>

        <div className="order-first lg:order-none h-24 w-24 sm:h-32 sm:w-32 lg:h-56 lg:w-56 lg:mt-3 rounded-full overflow-hidden">
          <img
            src="/images/profile.jpg"
            alt="Casper Hildebrand"
            width={400}
            height={400}
            className="h-full w-full object-cover"
          />
        </div>
      </div>

      <div className="space-y-5 text-text-secondary max-w-[62ch]">
        {t.intro.story.map((paragraph) => (
          <p key={paragraph} className="text-lg sm:text-xl leading-relaxed">
            <Marked text={paragraph} />
          </p>
        ))}
      </div>
    </section>
  );
}
