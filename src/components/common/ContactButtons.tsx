import { useLanguage } from "../../context/LanguageContext";
import { EMAIL, actionRow, cvPdf, primaryButton, secondaryButton } from "./links";

interface ContactButtonsProps {
  stacked?: boolean;
}

export default function ContactButtons({ stacked = false }: ContactButtonsProps) {
  const { t, language } = useLanguage();
  const pdf = cvPdf(language);

  return (
    <div className={`${actionRow} ${stacked ? "max-sm:flex-col max-sm:items-stretch" : ""}`}>
      <a href={`mailto:${EMAIL}`} className={primaryButton}>
        {t.contact.emailBtn}
      </a>
      <a href={pdf.url} download={pdf.fileName} className={secondaryButton}>
        {t.contact.cvBtn}
      </a>
    </div>
  );
}
