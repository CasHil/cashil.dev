import { existsSync } from "node:fs";
import { render, screen, within } from "@testing-library/react";
import { LanguageProvider } from "../../context/LanguageContext";
import { translations } from "../../i18n/translations";
import HeroSection from "./HeroSection";
import Highlights from "./Highlights";

function picturesIn(language: "en" | "nl") {
  localStorage.setItem("lang", language);
  const { container, unmount } = render(
    <LanguageProvider>
      <HeroSection />
      <Highlights />
    </LanguageProvider>,
  );
  const wide = Array.from(container.querySelectorAll("img"), (img) => img.getAttribute("src"));
  const phone = Array.from(container.querySelectorAll("source"), (source) => source.getAttribute("srcset"));
  unmount();
  localStorage.removeItem("lang");
  return { wide, phone };
}

test("Doubletake shows its example before and after a change, in its own row", () => {
  expect(picturesIn("en")).toEqual({
    wide: [
      "/images/casper-on-the-line.webp",
      "/images/highlights/bill-before-wide.webp",
      "/images/highlights/bill-after-wide.webp",
      "/images/highlights/blog-visual.webp",
      "/images/highlights/lessons-visual.webp",
      "/images/highlights/olaf-visual.webp",
    ],
    phone: ["/images/highlights/bill-before-phone.webp", "/images/highlights/bill-after-phone.webp"],
  });
});

test("a Dutch page shows the example in Dutch", () => {
  const { wide, phone } = picturesIn("nl");
  expect(wide.slice(1, 3)).toEqual(["/images/highlights/bill-before-wide-nl.webp", "/images/highlights/bill-after-wide-nl.webp"]);
  expect(phone).toEqual(["/images/highlights/bill-before-phone-nl.webp", "/images/highlights/bill-after-phone-nl.webp"]);
});

test("the photo in the opening loads right away and the others when they come near", () => {
  const { container } = render(
    <LanguageProvider>
      <HeroSection />
      <Highlights />
    </LanguageProvider>,
  );
  const loading = Array.from(container.querySelectorAll("img"), (img) => img.getAttribute("loading"));
  expect(loading).toEqual(["eager", "lazy", "lazy", "lazy", "lazy", "lazy"]);
});

test("the olaf-rs highlight leaves for its demo at olaf.cashil.dev, in English", () => {
  localStorage.setItem("lang", "nl");
  render(
    <LanguageProvider>
      <Highlights />
    </LanguageProvider>,
  );
  const link = screen.getByRole("link", { name: `olaf-rs ${translations.nl.nav.otherSite}` });
  expect(link).toHaveAttribute("href", "https://olaf.cashil.dev");
  expect(link).toHaveAttribute("hreflang", "en");
  expect(screen.getByRole("heading", { name: /^olaf-rs/ })).toBeInTheDocument();
  localStorage.removeItem("lang");
});

test("each project is one row and one link, Doubletake first, and Fractal Drawer isn't among them", () => {
  localStorage.setItem("lang", "en");
  render(
    <LanguageProvider>
      <Highlights />
    </LanguageProvider>,
  );
  const rows = screen.getAllByRole("listitem");
  expect(rows.map((row) => within(row).getByRole("heading", { level: 3 }).textContent)).toEqual([
    "Doubletake",
    "Blog",
    "Computer science lessons",
    "olaf-rs",
  ]);
  for (const row of rows) {
    expect(row).toHaveClass("relative");
    expect(within(row).getByRole("link")).toHaveClass("after:absolute", "after:inset-0");
  }
});

test.each(["en", "nl"] as const)("every picture on the home page exists in public/ (%s)", (language) => {
  const { wide, phone } = picturesIn(language);
  for (const url of [...wide, ...phone]) {
    expect(existsSync(`public${url}`)).toBe(true);
  }
});

test("the olaf-rs highlight has its own title and line in both languages, and leaves for the demo", async () => {
  vi.resetModules();
  const { translations: fresh } = await import("../../i18n/translations");
  const { OLAF_URL } = await import("../common/links");
  expect(OLAF_URL).toBe("https://olaf.cashil.dev");
  expect(fresh.en.intro.highlights.olafRs).toEqual({
    title: "olaf-rs",
    text: "Like a small Shazam in your browser: it names a recording from a few seconds of sound. Joren Six's Olaf, rewritten in Rust.",
  });
  expect(fresh.nl.intro.highlights.olafRs).toEqual({
    title: "olaf-rs",
    text: "Een kleine Shazam in je browser: hij herkent een opname aan een paar seconden geluid. Olaf van Joren Six, herschreven in Rust.",
  });
});

test("every highlight link names the language of the site it leads to", () => {
  const { container } = render(
    <LanguageProvider>
      <Highlights />
    </LanguageProvider>,
  );
  const languages = Array.from(container.querySelectorAll("a[hreflang]")).map((a) => [
    a.getAttribute("href"),
    a.getAttribute("hreflang"),
  ]);
  expect(languages).toEqual([
    ["https://github.com/CasHil/doubletake", "en"],
    ["https://blog.cashil.dev", "en"],
    ["https://informatica.cashil.dev", "nl"],
    ["https://olaf.cashil.dev", "en"],
  ]);
});
