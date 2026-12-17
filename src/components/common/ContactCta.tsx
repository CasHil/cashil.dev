import { useId } from "react";
import { useLanguage } from "../../context/LanguageContext";
import CopyEmail from "./CopyEmail";
import { EMAIL, actionRow, cvPdf, pageLead, pageTitle, primaryButton, secondaryButton } from "./links";

export default function ContactCta() {
  const { t, language } = useLanguage();
  const pdf = cvPdf(language);
  // Several pages are in the document at once (see Body), so a fixed id would repeat.
  const headingId = useId();

  return (
    <section
      aria-labelledby={headingId}
      // No box: a hairline closes the page, and the heading is as big as a page title.
      // After a list, the list's own closing hairline does that job, so there is only one line.
      className="border-t border-border-subtle pt-10 sm:pt-12 [[data-hairline-list]+&]:border-t-0 [[data-hairline-list]+&]:pt-0 grid gap-6 lg:grid-cols-2 lg:gap-12 lg:items-end"
    >
      <div className="space-y-4">
        <h2
          id={headingId}
          className={pageTitle}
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
        </div>
      </div>
    </section>
  );
}
