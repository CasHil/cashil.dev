import { useId } from "react";
import { useLanguage } from "../../context/LanguageContext";
import ProfileLinks from "./ProfileLinks";
import { EMAIL, actionRow, cvPdf, panel, panelLead, primaryButton, secondaryButton } from "./links";

export default function ContactCta() {
  const { t, language } = useLanguage();
  const pdf = cvPdf(language);
  // Several pages are in the document at once (see Body), so a fixed id would repeat.
  const headingId = useId();

  return (
    <section
      aria-labelledby={headingId}
      className={`${panel} grid gap-5 lg:grid-cols-2 lg:gap-12 lg:items-center`}
    >
      <div className="space-y-3">
        <h2
          id={headingId}
          className="font-display text-3xl sm:text-4xl font-extrabold text-on-ink"
        >
          {t.contact.heading}
        </h2>
        <p className={`${panelLead} max-w-[44ch]`}>{t.contact.availability}</p>
      </div>

      <div className="space-y-4 lg:justify-self-end">
        <p className="text-lg font-semibold text-on-ink select-all">{EMAIL}</p>
        <div className={actionRow}>
          <a href={`mailto:${EMAIL}`} className={primaryButton}>
            {t.contact.emailBtn}
          </a>
          <a href={pdf.url} download={pdf.fileName} className={secondaryButton}>
            {t.contact.cvBtn}
          </a>
          <ProfileLinks tone="panel" />
        </div>
      </div>
    </section>
  );
}
