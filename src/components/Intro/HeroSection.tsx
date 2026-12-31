import { useLanguage } from "../../context/LanguageContext";
import Marked from "../common/Marked";
import ContactButtons from "../common/ContactButtons";
import { splitHeadline } from "./headline";
import { pageLead, pageStack } from "../common/links";

function Headline() {
  const { before, number, after, now } = splitHeadline(useLanguage().t.intro.heroTitle);

  return (
    <h1 id="hero-title" className="font-extrabold text-text-primary lg:grid lg:grid-cols-2 lg:gap-8 lg:items-start">
      <span className="hero-count block">
        {before} <span className="hero-number block text-accent-text">{number}</span> {after}
      </span>{" "}
      <span className="mt-7 block max-w-[22ch] text-[1.9375rem] leading-[1.05] tracking-[-0.03em] sm:text-4xl lg:mt-0 lg:text-5xl">
        {now}
      </span>
    </h1>
  );
}

export default function HeroSection() {
  const { t } = useLanguage();

  return (
    <section aria-labelledby="hero-title" className={pageStack}>
      <div className="page-opening on-field pt-2 sm:pt-6">
        <div className="relative">
          <Headline />
          <div className="mt-4 lg:absolute lg:bottom-0 lg:left-1/2 lg:ml-4">
            <p className={`${pageLead} max-w-[36ch]`}>{t.intro.heroFacts}</p>
            <div className="mt-6">
              <ContactButtons />
            </div>
          </div>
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
