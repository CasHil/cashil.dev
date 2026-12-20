import { createContext, useContext, useState, type ReactNode } from "react";
import { type Language, type TranslationDictionary, translations } from "../i18n/translations";

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: TranslationDictionary;
}

function typesetText(text: string): string {
  return text
    .replace(/(?<=\p{L})'(?=\p{L})/gu, "\u2019")
    .replace(/ABN AMRO/g, "ABN\u00a0AMRO")
    .replace(/De Lage Waard/g, "De\u00a0Lage\u00a0Waard");
}

function typeset(dictionary: TranslationDictionary): TranslationDictionary {
  return JSON.parse(JSON.stringify(dictionary), (_key, value: unknown) =>
    typeof value === "string" ? typesetText(value) : value
  );
}

const typesetTranslations: Record<Language, TranslationDictionary> = {
  en: typeset(translations.en),
  nl: typeset(translations.nl),
};

function isLanguage(value: string | null): value is Language {
  return value === "en" || value === "nl";
}

function initialLanguage(): Language {
  if (typeof window === "undefined") return "en";
  const asked = new URLSearchParams(window.location.search).get("lang");
  if (isLanguage(asked)) return asked;
  const saved = localStorage.getItem("lang");
  if (isLanguage(saved)) return saved;
  return navigator.language.toLowerCase().startsWith("nl") ? "nl" : "en";
}

function applyLanguage(language: Language) {
  if (typeof window === "undefined") return;
  document.documentElement.lang = language;
  localStorage.setItem("lang", language);
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(() => {
    const initial = initialLanguage();
    applyLanguage(initial);
    return initial;
  });

  const setLanguage = (lang: Language) => {
    applyLanguage(lang);
    setLanguageState(lang);
  };

  const t = typesetTranslations[language];

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextType {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error("useLanguage must be used within a LanguageProvider");
  }
  return context;
}
