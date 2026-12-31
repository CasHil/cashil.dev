import { Link } from "../../platform/router";
import { useLanguage } from "../../context/LanguageContext";
import { pageLead, pageTitle, primaryButton } from "../common/links";

export default function NotFound() {
  const { t } = useLanguage();

  return (
    <div className="page-opening on-field space-y-8 pt-2 sm:pt-6">
      <h1 className={pageTitle}>{t.meta.notFoundTitle}</h1>
      <p className={pageLead}>{t.meta.notFoundReason}</p>
      <Link to="/" className={primaryButton}>
        {t.meta.notFoundHome}
      </Link>
    </div>
  );
}
