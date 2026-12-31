import { useLanguage } from "../../context/LanguageContext";
import Marked from "../common/Marked";
import BillScreen from "../common/BillScreen";
import ContactButtons from "../common/ContactButtons";
import { pageLead, pageTop } from "../common/links";

export default function HeroSection() {
  const { t } = useLanguage();

  return (
    <section
      aria-labelledby="hero-title"
      className={`${pageTop} grid gap-12 lg:grid-cols-[minmax(0,7fr)_minmax(0,6fr)] lg:items-end lg:gap-14 lg:pb-20`}
    >
      <div>
        <h1
          id="hero-title"
          className="-ml-[0.04em] font-extrabold text-[clamp(3rem,16.4vw,6.5rem)] lg:text-[clamp(4.4rem,7.4vw,6rem)] leading-[0.9] tracking-[-0.02em] text-text-primary"
        >
          {t.intro.heroTitle}
        </h1>

        <p className="mt-6 lg:mt-9 text-xl sm:text-2xl leading-[1.4] font-semibold text-text-primary max-w-[30ch]">
          <Marked text={t.intro.heroLead} />
        </p>
        <p className={`mt-3 ${pageLead} !text-lg !text-text-primary max-w-[36ch]`}>{t.intro.heroFacts}</p>

        <div className="mt-7">
          <ContactButtons />
        </div>
      </div>

      <BillScreen moment="after" label={t.intro.after} eager />
    </section>
  );
}
