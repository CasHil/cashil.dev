import { useId } from "react";
import { useLanguage } from "../../context/LanguageContext";
import ProfileLinks from "./ProfileLinks";
import { EMAIL, cvPdf, primaryButton, secondaryButton } from "./links";

export default function ContactCta() {
  const { t, language } = useLanguage();
  const pdf = cvPdf(language);
  // Several pages are in the document at once (see Body), so a fixed id would repeat.
  const headingId = useId();

  return (
    <section
      aria-labelledby={headingId}
      className="bg-ink rounded-[2rem] sm:rounded-[2.5rem] px-6 py-8 sm:px-10 sm:py-9 lg:px-12 lg:py-10 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between lg:gap-8"
    >
      <div className="space-y-1.5">
        <h2
          id={headingId}
          className="font-display text-3xl sm:text-4xl font-extrabold text-on-ink"
        >
          {t.contact.heading}
        </h2>
        <p className="text-lg font-semibold text-on-ink/80 select-all">{EMAIL}</p>
      </div>

      <div className="flex flex-wrap items-center gap-2 sm:gap-3">
        <a href={`mailto:${EMAIL}`} className={primaryButton}>
          {t.contact.emailBtn}
        </a>
        <a href={pdf.url} download={pdf.fileName} className={secondaryButton}>
          {t.contact.cvBtn}
        </a>
        <ProfileLinks tone="panel" />
      </div>
    </section>
  );
}
