import { existsSync } from "node:fs";
import { render, screen, within } from "@testing-library/react";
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

test("each highlight figure has a white picture for light and a navy one for dark", () => {
  const [blog, lessons, olaf] = figureClasses();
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
  expect(olaf).toEqual(expect.arrayContaining(["swap-picture-later", "bg-[url(/images/highlights/olaf-visual.webp)]"]));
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

test("the demo of Doubletake moves, except for visitors who ask for less motion", () => {
  const { container } = render(
    <LanguageProvider>
      <Highlights />
    </LanguageProvider>,
  );
  const demo = container.querySelector("picture");
  expect(demo?.querySelector("img")).toHaveAttribute("src", "/images/highlights/doubletake-clip.webp");
  const still = demo?.querySelector("source");
  expect(still).toHaveAttribute("media", "(prefers-reduced-motion: reduce)");
  expect(still).toHaveAttribute("srcset", "/images/highlights/doubletake-still.webp");
});

test("every highlight picture exists in public/", () => {
  const urls = figureClasses()
    .flat()
    .flatMap((name) => /url\((.+)\)/.exec(name)?.slice(1) ?? []);
  expect(urls).toHaveLength(5);
  for (const url of urls) {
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
