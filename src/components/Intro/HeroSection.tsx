import { useLanguage } from "../../context/LanguageContext";
import CasperOnTheLine from "../common/CasperOnTheLine";
import ContactButtons from "../common/ContactButtons";
import { homeTop } from "../common/links";

export default function HeroSection() {
  const { t } = useLanguage();

  return (
    <section aria-labelledby="hero-title" className={`${homeTop} !pb-0`}>
      <h1
        id="hero-title"
        className="-ml-[0.04em] font-extrabold text-[clamp(3rem,16.4vw,6.5rem)] lg:text-[clamp(5.8rem,9.6vw,8.2rem)] leading-[0.94] tracking-[-0.025em] text-text-primary lg:max-w-[9em]"
      >
        {t.intro.heroTitle}
      </h1>

      <p className="mt-5 lg:mt-9 text-xl sm:text-2xl leading-[1.4] font-medium text-text-primary max-w-[32ch] text-balance">{t.intro.heroLead}</p>

      <div className="relative mt-6 lg:mt-8 pb-8 lg:pb-14">
        <div className="w-fit">
          <ContactButtons stacked />
        </div>
        <CasperOnTheLine eager className="absolute bottom-0 right-0 sm:right-auto sm:left-[24rem] w-[28vw] sm:w-44" />
      </div>
    </section>
  );
}
