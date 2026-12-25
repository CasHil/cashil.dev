import { existsSync } from "node:fs";
import { render, screen } from "@testing-library/react";
import { LanguageProvider } from "../../context/LanguageContext";
import { translations } from "../../i18n/translations";
import Highlights from "./Highlights";

function figureClasses() {
  const { container, unmount } = render(
    <LanguageProvider>
      <Highlights />
    </LanguageProvider>,
  );
  const classes = Array.from(container.querySelectorAll(".swap-picture")).map((figure) => [...figure.classList]);
  unmount();
  return classes;
}

test("each highlight figure has a cream picture for light and a navy one for dark", () => {
  const [doubletake, blog, lessons, olaf, fractals] = figureClasses();
  expect(doubletake).toEqual(
    expect.arrayContaining([
      "swap-picture-lead",
      "bg-[url(/images/highlights/doubletake-visual.webp)]",
      "dark:bg-[url(/images/highlights/doubletake-visual-dark.webp)]",
    ]),
  );
  expect(blog).toEqual([
    "swap-picture",
    "bg-[url(/images/highlights/blog-visual.webp)]",
    "dark:bg-[url(/images/highlights/blog-visual-dark.webp)]",
    "absolute",
    "inset-0",
    "bg-cover",
    "bg-center",
  ]);
  expect(lessons).toEqual(
    expect.arrayContaining([
      "swap-picture-late",
      "bg-[url(/images/highlights/lessons-visual.webp)]",
      "dark:bg-[url(/images/highlights/lessons-visual-dark.webp)]",
    ]),
  );
  expect(fractals).toEqual(
    expect.arrayContaining(["swap-picture-latest", "bg-[url(/images/highlights/fractals-visual.webp)]"]),
  );
  expect(olaf).toEqual(expect.arrayContaining(["swap-picture-later", "bg-[url(/images/highlights/olaf-visual.webp)]"]));
});

test("the olaf-rs highlight leaves for its demo at olaf.cashil.dev, in English", () => {
  localStorage.setItem("lang", "nl");
  render(
    <LanguageProvider>
      <Highlights />
    </LanguageProvider>,
  );
  const link = screen.getByRole("link", { name: /Probeer de demo/ });
  expect(link).toHaveAttribute("href", "https://olaf.cashil.dev");
  expect(link).toHaveClass("min-h-[48px]", "self-start");
  expect(link).toHaveAccessibleName(`Probeer de demo ${translations.nl.nav.otherSite}`);
  expect(document.querySelector('a[aria-hidden="true"]')).toHaveAttribute("tabindex", "-1");
  expect(link).toHaveAttribute("hreflang", "en");
  expect(screen.getByRole("heading", { name: "olaf-rs" })).toBeInTheDocument();
  localStorage.removeItem("lang");
});

test("Doubletake comes first, across both columns, and leaves for its code on GitHub", () => {
  localStorage.setItem("lang", "en");
  const { container } = render(
    <LanguageProvider>
      <Highlights />
    </LanguageProvider>,
  );
  expect(screen.getAllByRole("heading", { level: 3 })[0]).toHaveTextContent("Doubletake");
  const link = screen.getByRole("link", { name: /View on GitHub/ });
  expect(link).toHaveAttribute("href", "https://github.com/CasHil/doubletake");
  expect(link).toHaveAttribute("hreflang", "en");
  const [lead, ...rest] = Array.from(container.querySelector(".grid")?.children ?? []);
  expect(lead).toHaveClass("sm:col-span-2", "sm:grid-cols-2");
  expect(rest).toHaveLength(4);
  for (const item of rest) expect(item.className).toBe("flex flex-col gap-5");
  localStorage.removeItem("lang");
});

test("the highlights sit two by two from 640px", () => {
  const { container } = render(
    <LanguageProvider>
      <Highlights />
    </LanguageProvider>,
  );
  expect(container.querySelector(".grid")?.className).toBe("grid gap-10 sm:grid-cols-2 sm:gap-8");
});

test("the Fractal Drawer highlight leaves for fractals.cashil.dev, in English", () => {
  localStorage.setItem("lang", "nl");
  render(
    <LanguageProvider>
      <Highlights />
    </LanguageProvider>,
  );
  const link = screen.getByRole("link", { name: /Ontdek de fractals/ });
  expect(link).toHaveAttribute("href", "https://fractals.cashil.dev");
  expect(link).toHaveAttribute("hreflang", "en");
  expect(screen.getByRole("heading", { name: "Fractal Drawer" })).toBeInTheDocument();
  expect([...document.querySelectorAll("img")].map((img) => img.getAttribute("src"))).toEqual([
    "/images/highlights/doubletake-slide.webp",
    "/images/highlights/blog-slide.webp",
    "/images/highlights/lessons-slide.webp",
    "/images/highlights/olaf-slide.webp",
    "/images/highlights/fractals-slide.webp",
  ]);
  localStorage.removeItem("lang");
});

test("every highlight picture exists in public/", () => {
  const urls = figureClasses()
    .flat()
    .flatMap((name) => /url\((.+)\)/.exec(name)?.slice(1) ?? []);
  expect(urls).toHaveLength(8);
  for (const url of urls) {
    expect(existsSync(`public${url}`)).toBe(true);
  }
});

test("the olaf-rs highlight has its own title, line and button in both languages, and leaves for the demo", async () => {
  vi.resetModules();
  const { translations: fresh } = await import("../../i18n/translations");
  const { OLAF_URL } = await import("../common/links");
  expect(OLAF_URL).toBe("https://olaf.cashil.dev");
  expect(fresh.en.intro.highlights.olafRs).toEqual({
    title: "olaf-rs",
    text: "Like a small Shazam in your browser: it names a recording from a few seconds of sound. Joren Six's Olaf, rewritten in Rust.",
    button: "Try the demo",
  });
  expect(fresh.nl.intro.highlights.olafRs).toEqual({
    title: "olaf-rs",
    text: "Een kleine Shazam in je browser: hij herkent een opname aan een paar seconden geluid. Olaf van Joren Six, herschreven in Rust.",
    button: "Probeer de demo",
  });
});

test("every highlight link names the language of the site it leads to", () => {
  const { container } = render(
    <LanguageProvider>
      <Highlights />
    </LanguageProvider>,
  );
  const languages = Array.from(container.querySelectorAll("a[hreflang]:not([aria-hidden])")).map((a) => [
    a.getAttribute("href"),
    a.getAttribute("hreflang"),
  ]);
  expect(languages).toEqual([
    ["https://github.com/CasHil/doubletake", "en"],
    ["https://blog.cashil.dev", "en"],
    ["https://informatica.cashil.dev", "nl"],
    ["https://olaf.cashil.dev", "en"],
    ["https://fractals.cashil.dev", "en"],
  ]);
});

test("each highlight link says the language of the site it leads to", () => {
  localStorage.setItem("lang", "en");
  const { container, unmount } = render(
    <LanguageProvider>
      <Highlights />
    </LanguageProvider>,
  );
  const languages = Array.from(container.querySelectorAll("a[hreflang]")).map((link) => [
    link.getAttribute("href"),
    link.getAttribute("hreflang"),
  ]);
  unmount();
  const byHost = Object.fromEntries(languages.map(([href, lang]) => [new URL(href ?? "").hostname, lang]));
  expect(byHost).toEqual({
    "github.com": "en",
    "blog.cashil.dev": "en",
    "informatica.cashil.dev": "nl",
    "olaf.cashil.dev": "en",
    "fractals.cashil.dev": "en",
  });
});
