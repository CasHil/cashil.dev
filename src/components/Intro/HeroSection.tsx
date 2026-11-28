import { useLanguage } from "../../context/LanguageContext";
import Marked from "../common/Marked";
import {
  EMAIL,
  actionRow,
  cvPdf,
  pageStack,
  pageTitle,
  panel,
  panelLead,
  primaryButton,
  secondaryButton,
} from "../common/links";

export default function HeroSection() {
  const { t, language } = useLanguage();
  const pdf = cvPdf(language);

  return (
    <section aria-labelledby="hero-title" className={pageStack}>
      <div
        className={`${panel} grid gap-6 lg:gap-12 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center`}
      >
        <div>
          <h1 id="hero-title" className={`${pageTitle} max-w-[17ch]`}>
            <Marked text={t.intro.heroTitle} />
          </h1>

          <p className={`mt-5 ${panelLead} max-w-[36ch]`}>{t.intro.heroFacts}</p>

          <div className={`mt-6 ${actionRow}`}>
            <a href={`mailto:${EMAIL}`} className={primaryButton}>
              {t.contact.emailBtn}
            </a>
            <a href={pdf.url} download={pdf.fileName} className={secondaryButton}>
              {t.contact.cvBtn}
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
