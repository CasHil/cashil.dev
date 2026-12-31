import { useLanguage } from "../../context/LanguageContext";
import Marked from "../common/Marked";
import ContactButtons from "../common/ContactButtons";
import { pageLead, pageTop } from "../common/links";

export default function HeroSection() {
  const { t } = useLanguage();

  return (
    <section aria-labelledby="hero-title" className={`${pageTop} lg:pb-16`}>
      <h1
        id="hero-title"
        className="-ml-[0.03em] font-display font-extrabold text-[clamp(2.5rem,10.4vw,4.75rem)] lg:text-[clamp(4.5rem,7.1vw,6.5rem)] leading-[0.95] tracking-[-0.022em] text-text-primary text-balance"
      >
        <Marked text={t.intro.heroTitle} />
      </h1>

      <p className={`mt-6 lg:mt-9 ${pageLead} max-w-[36ch]`}>{t.intro.heroFacts}</p>

      <div className="mt-6">
        <ContactButtons />
      </div>
    </section>
  );
}
