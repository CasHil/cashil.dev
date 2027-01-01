import { existsSync } from "node:fs";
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

function renderProjects() {
  localStorage.setItem("lang", "en");
  return render(
    <LanguageProvider>
      <Projects />
    </LanguageProvider>,
  );
}

test("the projects page lists the home page's four first, then the rest, each with one line", () => {
  renderProjects();
  const names = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
  expect(names).toEqual([
    "Doubletake",
    "Blog",
    "Computer science lessons",
    "olaf-rs",
    "Fractal Drawer",
    "cashil.dev",
    "Slidev brand",
    "tARget",
  ]);
  expect(project("Blog").getByText(t.projects.items.blog.text)).toBeInTheDocument();
});

test("the home page and the projects page call a project by the same name", () => {
  for (const language of [translations.en, translations.nl]) {
    for (const id of ["doubletake", "blog", "lessons", "olafRs"] as const) {
      expect(language.projects.items[id].name).toBe(language.intro.highlights[id].title);
    }
  }
});

test("each project links to its code, and to its site when it has one, with icons that say which project they open", () => {
  renderProjects();
  const fractals = project("Fractal Drawer");
  expect(fractals.getByRole("link", { name: "Visit the site: Fractal Drawer" })).toHaveAttribute("href", "https://fractals.cashil.dev");
  expect(fractals.getByTitle("See the code")).toHaveAttribute("href", "https://github.com/CasHil/Fractal-Drawer");
  expect(project("tARget").queryByTitle("Visit the site")).toBeNull();

  expect(screen.getAllByTitle("See the code")).toHaveLength(screen.getAllByRole("article").length);
  expect(screen.getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual([
    "https://doubletake.cashil.dev",
    "https://github.com/CasHil/doubletake",
    "https://blog.cashil.dev",
    "https://github.com/CasHil/blog",
    "https://informatica.cashil.dev",
    "https://github.com/CasHil/informatica",
    "https://olaf.cashil.dev",
    "https://github.com/CasHil/olaf-rs",
    "https://fractals.cashil.dev",
    "https://github.com/CasHil/Fractal-Drawer",
    "https://cashil.dev",
    "https://github.com/CasHil/cashil.dev",
    "https://github.com/CasHil/slidev-brand",
    "https://github.com/CasHil/tARget",
  ]);
});

test("each project shows its own picture, which opens the site, or the code without one", () => {
  const { container } = renderProjects();
  const pictures = Array.from(container.querySelectorAll("img"), (img) => img.getAttribute("src") ?? "");
  expect(pictures).toHaveLength(screen.getAllByRole("article").length);
  expect(new Set(pictures).size).toBe(pictures.length);
  for (const picture of pictures) expect(existsSync(`public${picture}`)).toBe(true);
  const behindPictures = Array.from(container.querySelectorAll("a:has(img)"), (a) => a.getAttribute("href"));
  expect(behindPictures[0]).toBe("https://doubletake.cashil.dev");
  expect(behindPictures.at(-1)).toBe("https://github.com/CasHil/tARget");
});

test("only a project with a film plays one in the middle of the screen, once", () => {
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(private readonly seen: (entries: { isIntersecting: boolean }[]) => void) {}
      observe() {
        this.seen([{ isIntersecting: true }]);
      }
      disconnect() {
        return undefined;
      }
    },
  );
  const { container } = renderProjects();
  const films = Array.from(container.querySelectorAll("video"), (video) => video.getAttribute("src") ?? "");
  expect(container.querySelector("video[loop]")).toBeNull();
  vi.unstubAllGlobals();
  expect(films).toEqual(["doubletake.mp4#t=0", "blog.mp4#t=1.1", "lessons.mp4#t=0.3", "olaf.mp4#t=0", "slidevBrand.mp4#t=0"].map((film) => `/images/highlights/${film}`));
  for (const film of films) expect(existsSync(`public${film.split("#")[0]}`)).toBe(true);
});

test("the projects link on the home page looks like every other text link in a page", () => {
  localStorage.setItem("lang", "en");
  render(
    <LanguageProvider>
      <WorkHighlights />
      <Highlights />
    </LanguageProvider>,
  );
  expect(screen.getByRole("link", { name: "All my projects" }).className).toBe(screen.getByRole("link", { name: t.intro.workLink }).className);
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
      expect(text).toMatch(/^\S.{20,}\.$/);
    }
  }
});
