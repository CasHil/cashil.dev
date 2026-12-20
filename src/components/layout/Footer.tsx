import { useLanguage } from "../../context/LanguageContext";
import { Link } from "../../platform/router";
import ProfileLinks from "../common/ProfileLinks";

export default function Footer() {
  const { t } = useLanguage();

  return (
    <footer className="pb-4 md:pb-10 flex items-center justify-between gap-4 text-sm text-text-muted print:hidden">
      <p>{t.sidebar.year}</p>
      <div className="flex items-center gap-2">
        <Link
          to="/projects"
          className="inline-flex items-center min-h-[44px] px-2 font-semibold text-text-muted hover:text-text-primary transition-colors rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          {t.nav.projects}
        </Link>
        <ProfileLinks />
      </div>
    </footer>
  );
}
