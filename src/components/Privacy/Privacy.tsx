import ContactCta from "../common/ContactCta";
import PageHeader from "../common/PageHeader";
import { useLanguage } from "../../context/LanguageContext";
import { pageStack } from "../common/links";

export default function Privacy() {
  const { t } = useLanguage();

  return (
    <div className={pageStack}>
      <PageHeader title={t.privacy.title} intro={t.privacy.intro} />

      <div data-hairline-list className="border-y border-border-subtle divide-y divide-border-subtle">
        {t.privacy.sections.map(({ heading, text }) => (
          <section key={heading} className="py-7 grid gap-3 sm:gap-10 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
            <h2 className="font-display text-xl sm:text-2xl font-extrabold text-text-primary leading-tight">{heading}</h2>
            <p className="max-w-[62ch] text-lg text-text-secondary leading-relaxed">{text}</p>
          </section>
        ))}
      </div>

      <ContactCta />
    </div>
  );
}
