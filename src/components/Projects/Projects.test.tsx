import { render, screen, within } from "@testing-library/react";
import { LanguageProvider } from "../../context/LanguageContext";
import { translations } from "../../i18n/translations";
import Highlights from "../Intro/Highlights";
import WorkHighlights from "../Intro/WorkHighlights";
import Projects from "./Projects";

const t = translations.en;

function project(name: string) {
  const heading = screen.getByRole("heading", { level: 2, name });
  const row = heading.closest("article");
  assert.exists(row);
  return within(row);
}

test("the projects page lists the home page's five first, in their own words, then the rest", () => {
  localStorage.setItem("lang", "en");
  render(
    <LanguageProvider>
      <Projects />
    </LanguageProvider>,
  );
  const names = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
  expect(names.slice(0, 6)).toEqual([
    t.intro.highlights.doubletake.title,
    t.intro.highlights.blog.title,
    t.intro.highlights.lessons.title,
    t.intro.highlights.olafRs.title,
    t.intro.highlights.fractals.title,
    t.projects.items.chords.name,
  ]);
  expect(project("Blog").getByText(t.intro.highlights.blog.text)).toBeInTheDocument();
  expect(project("Guitar chords").getByText(t.projects.items.chords.text)).toBeInTheDocument();
});

test("the projects page leads to how I work on them", () => {
  localStorage.setItem("lang", "en");
  render(
    <LanguageProvider>
      <Projects />
    </LanguageProvider>,
  );
  expect(screen.getByRole("link", { name: "How I work on these" })).toHaveAttribute("href", "/how-i-work");
});

test("each project links to its site, its code, or both", () => {
  localStorage.setItem("lang", "en");
  render(
    <LanguageProvider>
      <Projects />
    </LanguageProvider>,
  );
  const chords = project("Guitar chords");
  expect(chords.getByRole("link", { name: "Visit the site" })).toHaveAttribute("href", "https://chords.cashil.dev");
  expect(chords.queryByRole("link", { name: "See the code" })).toBeNull();

  const olaf = project("olaf-rs");
  expect(olaf.getByRole("link", { name: "Visit the site" })).toHaveAttribute("href", "https://olaf.cashil.dev");
  expect(olaf.getByRole("link", { name: "See the code" })).toHaveAttribute("href", "https://github.com/CasHil/olaf-rs");

  expect(screen.getAllByRole("link").map((a) => a.getAttribute("href")).slice(0, 11)).toEqual([
    "https://github.com/CasHil/doubletake",
    "https://blog.cashil.dev",
    "https://informatica.cashil.dev",
    "https://olaf.cashil.dev",
    "https://github.com/CasHil/olaf-rs",
    "https://fractals.cashil.dev",
    "https://chords.cashil.dev",
    "https://github.com/CasHil/cashil.dev",
    "https://github.com/CasHil/slidev-brand",
    "https://cashil.github.io/digitale_escaperoom_binaire_getallen",
    "https://github.com/CasHil/tARget",
  ]);
});

test("project links and the projects link on the home page look like every other text link in a page", () => {
  localStorage.setItem("lang", "en");
  const { unmount } = render(
    <LanguageProvider>
      <WorkHighlights />
    </LanguageProvider>,
  );
  const workLink = screen.getByRole("link", { name: t.intro.workLink }).className;
  unmount();
  render(
    <LanguageProvider>
      <Highlights />
      <Projects />
    </LanguageProvider>,
  );
  expect(screen.getByRole("link", { name: "All my projects" }).className).toBe(workLink);
  expect(screen.getAllByRole("link", { name: "See the code" })[0]?.className).toBe(workLink);
});

test("the home page's highlights end with a link to every project", () => {
  localStorage.setItem("lang", "en");
  render(
    <LanguageProvider>
      <Highlights />
    </LanguageProvider>,
  );
  expect(screen.getByRole("link", { name: "All my projects" })).toHaveAttribute("href", "/projects");
});

test("every project has a name and a sentence, in both languages", async () => {
  vi.resetModules();
  const fresh = (await import("../../i18n/translations")).translations;
  for (const language of [fresh.en, fresh.nl]) {
    const { title, intro, site, code, items } = language.projects;
    for (const label of [title, site, code, language.meta.projects, language.intro.projectsLink]) {
      expect(label.trim().length).toBeGreaterThan(1);
    }
    expect(intro).toMatch(/^\S.{20,}\.$/);
    expect(Object.keys(items)).toEqual(Object.keys(t.projects.items));
    for (const { name, text } of Object.values(items)) {
      expect(name.trim().length).toBeGreaterThan(3);
      expect(text).toMatch(/^\S.{40,}\.$/);
    }
  }
});
