import { useLanguage } from "../../context/LanguageContext";
import { Link } from "../../platform/router";
import ProfileLinks from "../common/ProfileLinks";

export default function Footer() {
  const { t } = useLanguage();

  return (
    <footer className="pb-4 md:pb-10 flex items-center justify-between gap-4 text-sm text-text-muted print:hidden">
      <div className="flex flex-wrap items-center gap-x-4">
        <p>{t.sidebar.year}</p>
        <Link
          to="/privacy"
          className="inline-flex items-center min-h-[44px] underline underline-offset-4 decoration-text-muted/50 hover:text-text-primary transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          {t.privacy.footerLink}
        </Link>
      </div>
      <ProfileLinks />
    </footer>
  );
}
