import { useLanguage } from "../../context/LanguageContext";
import ProfileLinks from "../common/ProfileLinks";

export default function Footer() {
  const { t } = useLanguage();

  return (
    <footer className="pb-4 md:pb-10 flex items-center justify-between gap-4 text-sm text-text-muted print:hidden">
      <p>{t.sidebar.year}</p>
      <ProfileLinks />
    </footer>
  );
}
