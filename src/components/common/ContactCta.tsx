import { useId } from "react";
import { useLanguage } from "../../context/LanguageContext";
import CopyEmail from "./CopyEmail";
import ProfileLinks from "./ProfileLinks";
import { EMAIL, actionRow, cvPdf, pageLead, primaryButton, secondaryButton } from "./links";

export default function ContactCta() {
  const { t, language } = useLanguage();
  const pdf = cvPdf(language);
  // Several pages are in the document at once (see Body), so a fixed id would repeat.
  const headingId = useId();

  return (
    <section
      aria-labelledby={headingId}
      // No box: a hairline closes the page, and the address is the biggest thing after it.
      className="border-t border-border-subtle pt-10 sm:pt-12 grid gap-6 lg:grid-cols-2 lg:gap-12 lg:items-end"
    >
      <div className="space-y-3">
        <h2
          id={headingId}
          className="font-display text-3xl sm:text-4xl font-extrabold text-text-primary"
        >
          {t.contact.heading}
        </h2>
        <p className={`${pageLead} max-w-[44ch]`}>{t.contact.availability}</p>
      </div>

      <div className="space-y-5 lg:justify-self-end">
        <CopyEmail />
        <div className={actionRow}>
          <a href={`mailto:${EMAIL}`} className={primaryButton}>
            {t.contact.emailBtn}
          </a>
          <a href={pdf.url} download={pdf.fileName} className={secondaryButton}>
            {t.contact.cvBtn}
          </a>
          <ProfileLinks />
        </div>
      </div>
    </section>
  );
}
