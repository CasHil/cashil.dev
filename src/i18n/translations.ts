import { enLocale } from "./locales/en";
import { nlLocale } from "./locales/nl";
import type { Language, TranslationDictionary } from "./types";

export type { Language, TranslationDictionary } from "./types";

export const translations: Record<Language, TranslationDictionary> = {
  en: enLocale,
  nl: nlLocale,
};
