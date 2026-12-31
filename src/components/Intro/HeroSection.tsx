import { useLanguage } from "../../context/LanguageContext";
import Marked from "../common/Marked";
import CasperOnTheLine from "../common/CasperOnTheLine";
import ContactButtons from "../common/ContactButtons";
import { homeTop, pageLead } from "../common/links";

export default function HeroSection() {
  const { t } = useLanguage();

  return (
    <section aria-labelledby="hero-title" className={homeTop}>
      <h1
        id="hero-title"
        className="-ml-[0.04em] font-extrabold text-[clamp(3rem,16.4vw,6.5rem)] lg:text-[clamp(5.8rem,9.6vw,8.2rem)] leading-[0.94] tracking-[-0.025em] text-text-primary lg:max-w-[9em]"
      >
        {t.intro.heroTitle}
      </h1>

      <div className="mt-5 lg:mt-8 flex items-end justify-between gap-3 border-b border-accent">
        <p className="pb-6 lg:pb-9 text-[1.1875rem] sm:text-2xl leading-[1.4] font-semibold text-text-primary max-w-[32ch] text-balance">
          <Marked text={t.intro.heroLead} />
        </p>
        <CasperOnTheLine eager className="w-28 sm:w-44 lg:mr-44" />
      </div>

      <div className="mt-6 lg:mt-8 grid gap-6 lg:flex lg:items-center lg:justify-between">
        <p className={`${pageLead} !text-lg max-w-[36ch]`}>{t.intro.heroFacts}</p>
        <ContactButtons />
      </div>
    </section>
  );
}
