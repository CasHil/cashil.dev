import { Link } from "react-router-dom";
import { useLanguage } from "../../context/LanguageContext";
import { pageTitle, primaryButton } from "../common/links";

/** What a path outside the navigation shows: that it doesn't exist, and the way back. */
export default function NotFound() {
  const { t } = useLanguage();

  return (
    <div className="space-y-8 pt-2 sm:pt-6">
      <h1 className={pageTitle}>{t.meta.notFoundTitle}</h1>
      <Link to="/" className={primaryButton}>
        {t.meta.notFoundHome}
      </Link>
    </div>
  );
}
