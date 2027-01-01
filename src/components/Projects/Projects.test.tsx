import { existsSync } from "node:fs";
import { fireEvent, render, screen, within } from "@testing-library/react";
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

test("each project links to its site, its code, or both, with an icon that says which project it opens", () => {
  renderProjects();
  const fractals = project("Fractal Drawer");
  expect(fractals.getByRole("link", { name: "Visit the site: Fractal Drawer" })).toHaveAttribute("href", "https://fractals.cashil.dev");
  expect(fractals.queryByRole("link", { name: /See the code/ })).toBeNull();
  expect(project("olaf-rs").getByTitle("See the code")).toHaveAttribute("href", "https://github.com/CasHil/olaf-rs");

  expect(screen.getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual([
    "https://github.com/CasHil/doubletake",
    "https://blog.cashil.dev",
    "https://informatica.cashil.dev",
    "https://olaf.cashil.dev",
    "https://github.com/CasHil/olaf-rs",
    "https://fractals.cashil.dev",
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
  expect(behindPictures[0]).toBe("https://github.com/CasHil/doubletake");
  expect(behindPictures[3]).toBe("https://olaf.cashil.dev");
});

test("only a project with a film plays one in the middle of the screen, from the last frame its picture shows", () => {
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
  const videos = Array.from(container.querySelectorAll("video"));
  const films = videos.map((video) => video.getAttribute("src") ?? "");
  const [first] = videos;
  assert.exists(first);
  Object.defineProperty(first, "duration", { value: 8 });
  fireEvent.loadedMetadata(first);
  expect(first.currentTime).toBe(7);
  vi.unstubAllGlobals();
  expect(films).toEqual(["doubletake", "blog", "lessons", "olaf", "slidevBrand"].map((name) => `/images/highlights/${name}.mp4`));
  for (const film of films) expect(existsSync(`public${film}`)).toBe(true);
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
