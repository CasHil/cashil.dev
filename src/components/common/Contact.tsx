import { useId } from "react";
import { useLanguage } from "../../context/LanguageContext";
import CopyEmail from "./CopyEmail";
import ContactButtons from "./ContactButtons";
import { pageEnd, pageTitle, pageWidth } from "./links";

export default function Contact() {
  const { t } = useLanguage();
  const headingId = useId();

  return (
    <div className={pageEnd}>
      <section aria-labelledby={headingId} className={pageWidth}>
        <div className="border-b border-border-subtle pt-10 sm:pt-12 sm:flex sm:items-end sm:justify-between sm:gap-8">
          <div className="space-y-5 pb-6 sm:pb-12">
            <h2 id={headingId} className={pageTitle}>
              {t.contact.heading}
            </h2>
            <CopyEmail />
            <ContactButtons />
          </div>

          <img
            src="/images/casper-on-the-line.webp"
            alt="Casper Hildebrand"
            width={411}
            height={356}
            loading="lazy"
            className="ml-auto h-auto w-32 sm:w-44 print:hidden"
          />
        </div>
      </section>
    </div>
  );
}
