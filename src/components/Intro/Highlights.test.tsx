import { existsSync } from "node:fs";
import { act, render, screen, within } from "@testing-library/react";
import { LanguageProvider } from "../../context/LanguageContext";
import { translations } from "../../i18n/translations";
import HeroSection from "./HeroSection";
import Highlights from "./Highlights";

test("each project shows its own picture, which is in public/", () => {
  const { container } = render(
    <LanguageProvider>
      <Highlights />
    </LanguageProvider>,
  );
  const pictures = Array.from(container.querySelectorAll("img"), (img) => img.getAttribute("src"));
  expect(pictures).toEqual([
    "/images/highlights/doubletake.webp",
    "/images/objects/tab-key.webp",
    "/images/objects/snowman-phone.webp",
    "/images/objects/duck.webp",
  ]);
  const forWideScreens = Array.from(container.querySelectorAll("source"), (source) => source.getAttribute("srcset"));
  for (const picture of [...pictures, ...forWideScreens, "/images/highlights/doubletake-phone.mp4", "/images/highlights/doubletake.mp4"]) {
    expect(existsSync(`public${picture}`)).toBe(true);
  }
});

test("the photo in the opening loads right away and the others when they come near", () => {
  const { container } = render(
    <LanguageProvider>
      <HeroSection />
      <Highlights />
    </LanguageProvider>,
  );
  const loading = Array.from(container.querySelectorAll("img"), (img) => img.getAttribute("loading"));
  expect(loading).toEqual(["eager", "lazy", "lazy", "lazy", "lazy"]);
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
    "olaf-rs",
    "Computer science lessons",
  ]);
  for (const row of rows) {
    expect(row).toHaveClass("relative");
    expect(within(row).getByRole("link")).toHaveClass("after:absolute", "after:inset-0");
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
    ["https://olaf.cashil.dev", "en"],
    ["https://informatica.cashil.dev", "nl"],
  ]);
});

type Report = (entries: Pick<IntersectionObserverEntry, "isIntersecting" | "intersectionRatio">[]) => void;

function filmsAfterScrolling(reducedMotion: boolean, intersectionRatio: number): (string | null)[] {
  const reports: Report[] = [];
  vi.stubGlobal("matchMedia", () => ({ matches: reducedMotion }));
  vi.stubGlobal("IntersectionObserver", class {
    observe = vi.fn<() => void>();
    disconnect = vi.fn<() => void>();
    constructor(report: Report) {
      reports.push(report);
    }
  });
  const { container } = render(
    <LanguageProvider>
      <Highlights />
    </LanguageProvider>,
  );
  act(() => {
    reports.forEach((report) => {
      report([{ isIntersecting: true, intersectionRatio }]);
    });
  });
  vi.unstubAllGlobals();
  return Array.from(container.querySelectorAll("video source"), (film) => film.getAttribute("src"));
}

test("Doubletake's film waits until all of it is in view", () => {
  expect(filmsAfterScrolling(false, 0.5)).toEqual([]);
  expect(filmsAfterScrolling(false, 1)).toEqual(["/images/highlights/doubletake-phone.mp4", "/images/highlights/doubletake.mp4"]);
});

test("with reduced motion no project moves", () => {
  expect(filmsAfterScrolling(true, 1)).toEqual([]);
});
