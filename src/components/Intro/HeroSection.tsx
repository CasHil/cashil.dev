import { useLanguage } from "../../context/LanguageContext";
import Marked from "../common/Marked";
import ContactButtons from "../common/ContactButtons";
import { pageLead, pageStack, pageTitle } from "../common/links";

export default function HeroSection() {
  const { t } = useLanguage();

  return (
    <section aria-labelledby="hero-title" className={pageStack}>
      <div className="pt-2 sm:pt-6">
        <h1 id="hero-title" className={`${pageTitle} max-w-[17ch] lg:max-w-[22ch]`}>
          <Marked text={t.intro.heroTitle} />
        </h1>

        <p className={`mt-5 ${pageLead} max-w-[36ch]`}>{t.intro.heroFacts}</p>

        <div className="mt-6">
          <ContactButtons />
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
