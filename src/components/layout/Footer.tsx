import { useLanguage } from "../../context/LanguageContext";
import ProfileLinks from "../common/ProfileLinks";

// LinkedIn and GitHub sit here, on every page, so they never crowd the contact buttons on a phone.
export default function Footer() {
  const { t } = useLanguage();

  return (
    <footer className="pb-4 md:pb-10 flex items-center justify-between gap-4 text-sm text-text-muted print:hidden">
      <p>{t.sidebar.year}</p>
      <ProfileLinks />
    </footer>
  );
}
