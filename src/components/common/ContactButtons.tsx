import { useLanguage } from "../../context/LanguageContext";
import { EMAIL, actionRow, cvPdf, primaryButton, secondaryButton } from "./links";

export default function ContactButtons() {
  const { t, language } = useLanguage();
  const pdf = cvPdf(language);

  return (
    <div className={actionRow}>
      <a href={`mailto:${EMAIL}`} className={primaryButton}>
        {t.contact.emailBtn}
      </a>
      <a href={pdf.url} download={pdf.fileName} className={secondaryButton}>
        {t.contact.cvBtn}
      </a>
    </div>
  );
}
