import { useId } from "react";
import { useLanguage } from "../../context/LanguageContext";
import CopyEmail from "./CopyEmail";
import ContactButtons from "./ContactButtons";
import { pageEnd, pageWidth, sectionTitle } from "./links";

export default function Contact() {
  const { t } = useLanguage();
  const headingId = useId();

  return (
    <div className={pageEnd}>
      <section aria-labelledby={headingId} className={pageWidth}>
        <div className="border-b border-border-subtle pt-10 sm:pt-12">
          <h2 id={headingId} className={sectionTitle}>
            {t.contact.heading}
          </h2>
          <div className="mt-3">
            <CopyEmail />
          </div>
          <div className="mt-4 flex items-end gap-7 sm:gap-10">
            <div className="flex-none pb-6 sm:pb-10">
              <ContactButtons stacked />
            </div>

            <img
              src="/images/casper-on-the-line.webp"
              alt="Casper Hildebrand"
              width={411}
              height={356}
              loading="lazy"
              className="min-w-0 h-auto w-36 sm:-mt-28 sm:w-48 print:hidden"
            />
          </div>
        </div>
      </section>
    </div>
  );
}
