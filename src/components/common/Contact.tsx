import { useId } from "react";
import { useLanguage } from "../../context/LanguageContext";
import CopyEmail from "./CopyEmail";
import CasperOnTheLine from "./CasperOnTheLine";
import ContactButtons from "./ContactButtons";
import { pageEnd, pageWidth, sectionTitle } from "./links";

interface ContactProps {
  photo: boolean;
}

export default function Contact({ photo }: ContactProps) {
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
            <div className={`${photo ? "flex-none" : ""} pb-6 sm:pb-10`}>
              <ContactButtons stacked={photo} />
            </div>
            {photo && <CasperOnTheLine className="min-w-0 !flex-initial w-36 sm:-mt-28 sm:w-48" />}
          </div>
        </div>
      </section>
    </div>
  );
}
