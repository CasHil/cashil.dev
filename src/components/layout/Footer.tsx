import { useLanguage } from "../../context/LanguageContext";

export default function Footer() {
  const { t } = useLanguage();

  return (
    <footer className="pb-4 md:pb-10 text-sm text-text-muted print:hidden space-y-1">
      <p>{t.sidebar.year}</p>
      <p className="max-w-[60ch]">{t.sidebar.privacy}</p>
    </footer>
  );
}
