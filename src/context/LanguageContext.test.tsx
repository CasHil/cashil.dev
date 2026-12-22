import { renderHook } from "@testing-library/react";

async function freshCopy(lang: "en" | "nl") {
  vi.resetModules();
  localStorage.setItem("lang", lang);
  const { LanguageProvider, useLanguage } = await import("./LanguageContext");
  const { translations } = await import("../i18n/translations");
  const { result } = renderHook(() => useLanguage(), { wrapper: LanguageProvider });
  localStorage.removeItem("lang");
  return { shown: result.current.t, written: translations[lang] };
}

test.each(["en", "nl"] as const)("the %s copy is shown as written, with only its typography changed", async (lang) => {
  const { shown, written } = await freshCopy(lang);
  const plain = JSON.stringify(shown).replaceAll("\u00a0", " ").replaceAll("\u2019", "'");
  expect(JSON.parse(plain)).toEqual(JSON.parse(JSON.stringify(written).replaceAll("\u2019", "'")));
});

test("names don't break across lines and apostrophes are curly, however deep the text sits", async () => {
  const { shown, written } = await freshCopy("en");
  expect(JSON.stringify(written)).toMatch(/ABN AMRO/);
  expect(JSON.stringify(shown)).not.toMatch(/ABN AMRO|De Lage Waard|\p{L}'\p{L}/u);
  expect(JSON.stringify(shown)).toContain("ABN\u00a0AMRO");
});

test("the written copy itself stays as it is", async () => {
  const { shown, written } = await freshCopy("en");
  expect(shown).not.toBe(written);
  expect(JSON.stringify(written)).not.toContain("ABN\u00a0AMRO");
});

test("useLanguage outside its provider says what to wrap", async () => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  const { useLanguage } = await import("./LanguageContext");
  expect(() => renderHook(() => useLanguage())).toThrow("useLanguage must be used within a LanguageProvider");
});
