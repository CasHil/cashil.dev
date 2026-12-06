import { useLanguage } from "../../context/LanguageContext";

export default function Footer() {
  const { t } = useLanguage();

  return (
    <footer className="pb-4 md:pb-10 text-sm text-text-muted print:hidden flex flex-col gap-2 sm:flex-row sm:gap-6">
      <p>{t.sidebar.year}</p>
      <p>{t.sidebar.privacy}</p>
    </footer>
  );
}
