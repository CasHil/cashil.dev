import { Link } from "react-router-dom";
import { useLanguage } from "../../context/LanguageContext";
import ContactCta from "../common/ContactCta";
import PageHeader from "../common/PageHeader";
import { pageStack, primaryButton } from "../common/links";

/** What a path outside the navigation shows. */
export default function NotFound() {
  const { t } = useLanguage();

  return (
    <div className={pageStack}>
      <PageHeader
        title={t.meta.notFoundTitle}
        intro={t.meta.notFoundIntro}
        actions={
          <Link to="/" className={primaryButton}>
            {t.meta.notFoundHome}
          </Link>
        }
      />
      <ContactCta />
    </div>
  );
}
