import { assert } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import App from "./App";
import { translations } from "./i18n/translations";


test("renders navigation and portfolio content", () => {
  render(<App />);
  const overviewLinks = screen.getAllByText(/overview|overzicht/i);
  expect(overviewLinks.length).toBeGreaterThan(0);
});

test("switches language with one button named after the other language", () => {
  localStorage.setItem("lang", "en");
  render(<App />);

  fireEvent.click(screen.getByRole("button", { name: /^nederlands$/i }));
  expect(screen.getAllByText(/Overzicht/i).length).toBeGreaterThan(0);
  expect(document.title).toBe(translations.nl.meta.home);
  expect(document.documentElement.lang).toBe("nl");
  expect(localStorage.getItem("lang")).toBe("nl");

  fireEvent.click(screen.getByRole("button", { name: /^english$/i }));
  expect(screen.getAllByText(/Overview/i).length).toBeGreaterThan(0);
});

test("opens in the language a link asks for with ?lang=", () => {
  localStorage.setItem("lang", "en");
  window.history.replaceState(null, "", "/?lang=nl");
  render(<App />);
  expect(screen.getAllByText(/Overzicht/i).length).toBeGreaterThan(0);
  expect(localStorage.getItem("lang")).toBe("nl");
  window.history.replaceState(null, "", "/");
});

test("toggles theme between light and dark, and remembers the choice", () => {
  localStorage.setItem("lang", "en");
  localStorage.setItem("theme", "light");
  render(<App />);
  expect(document.documentElement.classList.contains("dark")).toBe(false);

  fireEvent.click(screen.getByRole("button", { name: /switch to dark theme/i }));
  expect(document.documentElement.classList.contains("dark")).toBe(true);
  expect(localStorage.getItem("theme")).toBe("dark");

  fireEvent.click(screen.getByRole("button", { name: /switch to light theme/i }));
  expect(document.documentElement.classList.contains("dark")).toBe(false);
  expect(localStorage.getItem("theme")).toBe("light");
});

const canonical = () => document.head.querySelector('link[rel="canonical"]')?.getAttribute("href");
const description = () =>
  document.head
    .querySelector('meta[name="description"]')
    ?.getAttribute("content")
    ?.replace(/ /g, " ");

test("every page has its own browser title, in the language of the page", () => {
  const routes = ["/", "/work-experience", "/education", "/cv", "/projects", "/privacy"];
  document.head.innerHTML =
    '<meta name="description" content="" /><link rel="canonical" href="https://cashil.dev/" />';
  for (const language of ["en", "nl"] as const) {
    localStorage.setItem("lang", language);
    const meta = translations[language].meta;
    const titles = [meta.home, meta.work, meta.education, meta.cv, meta.projects, meta.privacy];
    routes.forEach((route, at) => {
      window.history.pushState({}, "", route);
      const { unmount } = render(<App />);
      expect(document.title).toBe(titles[at]);
      expect(canonical()).toBe(`https://cashil.dev${route}`);
      expect(description()).toBe(meta.description);
      unmount();
    });
  }
  const en = translations.en.meta;
  expect(new Set([en.home, en.work, en.education, en.cv, en.projects, en.privacy]).size).toBe(6);
  localStorage.setItem("lang", "en");
  window.history.pushState({}, "", "/");
});

test("a path that does not exist says so and offers the way back", () => {
  localStorage.setItem("lang", "en");
  window.history.pushState({}, "", "/nothing-here");
  const { unmount } = render(<App />);

  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/page not found/i);
  expect(screen.getByRole("link", { name: /to the overview/i })).toHaveAttribute("href", "/");
  expect(document.title).toBe(translations.en.meta.notFoundTitle);
  expect(document.head.querySelector('meta[name="robots"]')?.getAttribute("content")).toBe("noindex");
  expect(document.head.querySelector('link[rel="canonical"]')).toBeNull();

  unmount();
  window.history.pushState({}, "", "/");
  render(<App />);
  expect(document.head.querySelector('meta[name="robots"]')).toBeNull();
  expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe(
    "https://cashil.dev/"
  );
});

test("the title of every page after the home page is the same size", () => {
  const sizes = new Set<string>();
  for (const route of ["/work-experience", "/education", "/cv", "/projects", "/privacy"]) {
    window.history.pushState({}, "", route);
    const { unmount } = render(<App />);
    const title = screen.getByRole("heading", { level: 1 });
    sizes.add((title.className.match(/(?:^|\s)(?:sm:)?text-(?:xs|sm|base|lg|\d?xl|\[\S+\])(?=\s|$)/g) ?? []).map((c) => c.trim()).toSorted().join(" "));
    unmount();
  }
  expect(sizes.size).toBe(1);
  window.history.pushState({}, "", "/");
});

test("the home headline is larger than the title of any other page, at every width", () => {
  window.history.pushState({}, "", "/");
  render(<App />);
  const { className } = screen.getByRole("heading", { level: 1 });
  const smallest = (prefix: string) => Number(new RegExp(`(?:^|\\s)${prefix}text-\\[clamp\\(([\\d.]+)rem`).exec(className)?.[1]);
  expect(smallest("")).toBeGreaterThan(2.25);
  expect(smallest("lg:")).toBeGreaterThan(3.75);
});

test("the home page leads with its projects, then the story, then the short version", () => {
  localStorage.setItem("lang", "en");
  window.history.pushState({}, "", "/");
  render(<App />);
  const text = document.querySelector("main")?.textContent ?? "";
  const order = ["Things I work on", "likes explaining as much as building", "The short version", "Get in touch"].map((words) => text.indexOf(words));
  expect(order).toEqual(order.toSorted((a, b) => a - b));
  expect(order).not.toContain(-1);
});

test("the contact block goes from its heading straight to the email address", () => {
  localStorage.setItem("lang", "en");
  window.history.pushState({}, "", "/");
  render(<App />);
  const contact = screen.getByRole("region", { name: "Get in touch" });
  expect(within(contact).getByRole("link", { name: "Email me" })).toBeInTheDocument();
  expect(contact.querySelector("h2 ~ p")).toBeNull();
});

test("his photo is on a page once: in the opening of the home page, in the contact block of the others", () => {
  localStorage.setItem("lang", "en");
  for (const [address, region] of [["/", "Software engineer who teaches"], ["/projects", "Get in touch"]] as const) {
    window.history.pushState({}, "", address);
    const { unmount } = render(<App />);
    const photo = screen.getByRole("img", { name: "Casper Hildebrand" });
    expect(screen.getByRole("region", { name: region })).toContainElement(photo);
    expect(photo).toBe(photo.parentElement?.lastElementChild);
    unmount();
  }
  window.history.pushState({}, "", "/");
});

test("the education page leads with the degree, like the CV", () => {
  localStorage.setItem("lang", "en");
  window.history.pushState({}, "", "/education");
  render(<App />);
  expect(screen.getByRole("heading", { level: 2, name: "MSc Computer Science" })).toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: "Delft University of Technology" })).toBeNull();
  window.history.pushState({}, "", "/");
});

test("the skip link and the navigation are named in Dutch on the Dutch site", () => {
  localStorage.setItem("lang", "nl");
  const { unmount } = render(<App />);
  expect(screen.getByRole("link", { name: translations.nl.nav.skip })).toBeInTheDocument();
  expect(screen.getByRole("navigation", { name: translations.nl.nav.main })).toBeInTheDocument();
  unmount();
  localStorage.setItem("lang", "en");
});

test("renders skip link targeting main content", () => {
  localStorage.setItem("lang", "en");
  render(<App />);
  const skipLink = screen.getByRole("link", { name: /skip to main content/i });
  expect(skipLink).toBeInTheDocument();
  expect(skipLink).toHaveAttribute("href", "#main-content");
});

test("renders accessible main landmark with id", () => {
  render(<App />);
  const main = screen.getByRole("main");
  expect(main).toBeInTheDocument();
  expect(main).toHaveAttribute("id", "main-content");
});

test("renders CV navigation link", () => {
  render(<App />);
  const cvLinks = screen.getAllByRole("link", { name: /cv/i });
  expect(cvLinks.length).toBeGreaterThan(0);
});

function shape(value: unknown): unknown {
  if (Array.isArray(value)) return { array: value.length };
  if (typeof value === "object" && value !== null) {
    return Object.fromEntries(
      Object.entries(value)
        .toSorted(([a], [b]) => a.localeCompare(b))
        .map(([key, entry]) => [key, shape(entry)])
    );
  }
  return typeof value;
}

test("maintains 100% bilingual parity across all domains in translations", () => {
  expect(shape(translations.en)).toEqual(shape(translations.nl));
});

test("home page tells the story and offers email and CV actions", () => {
  window.history.pushState({}, "", "/");
  render(<App />);

  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/^Software engineer/);
  expect(screen.getAllByText(/Tikkie/).length).toBeGreaterThan(0);
  expect(screen.getByRole("heading", { name: /the short version|in het kort/i })).toBeInTheDocument();
  expect(screen.getAllByText(/Bitsized/i).length).toBeGreaterThan(0);

  const emailLinks = screen.getAllByRole("link", { name: /email me|mail me/i });
  expect(emailLinks.length).toBeGreaterThan(0);
  expect(emailLinks[0]).toHaveAttribute("href", "mailto:hello@cashil.dev");

  const cvLinks = screen.getAllByRole("link", { name: /download cv/i });
  expect(cvLinks[0]).toHaveAttribute("href", "/cv/Casper_Hildebrand_CV.pdf");
});

test("every page except the CV, the privacy statement and Not found ends with a contact call to action", () => {
  for (const route of ["/", "/work-experience", "/education", "/projects"]) {
    window.history.pushState({}, "", route);
    const { unmount } = render(<App />);
    expect(screen.getByRole("heading", { name: /get in touch|neem contact op/i })).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /email me|mail me/i }).length).toBeGreaterThan(0);
    unmount();
  }
  for (const route of ["/cv", "/privacy", "/nothing-here"]) {
    window.history.pushState({}, "", route);
    const { unmount } = render(<App />);
    expect(screen.queryByRole("heading", { name: /get in touch|neem contact op/i })).toBeNull();
    unmount();
  }
  window.history.pushState({}, "", "/");
});

test("the footer links to LinkedIn and GitHub", () => {
  render(<App />);
  expect(screen.getByRole("link", { name: "LinkedIn" })).toHaveAttribute(
    "href",
    "https://www.linkedin.com/in/casper-hildebrand/"
  );
  expect(screen.getByRole("link", { name: "GitHub" })).toHaveAttribute("href", "https://github.com/CasHil");
});

test("education page links to the published thesis record", () => {
  window.history.pushState({}, "", "/education");
  render(<App />);
  const link = screen.getByRole("link", { name: /thesis|scriptie/i });
  expect(link).toHaveAttribute(
    "href",
    "https://repository.tudelft.nl/record/uuid:f4aceeec-5947-4578-834c-4bb43288c91a"
  );
});

test("CV page offers the PDF in the site language and links the other language", () => {
  localStorage.setItem("lang", "en");
  window.history.pushState({}, "", "/cv");
  const { unmount } = render(<App />);

  const downloadEn = screen.getByRole("link", { name: /^download pdf$/i });
  expect(downloadEn).toHaveAttribute("href", "/cv/Casper_Hildebrand_CV.pdf");
  expect(downloadEn).toHaveAttribute("download", "Casper_Hildebrand_CV.pdf");
  expect(screen.getByRole("link", { name: /dutch version/i })).toHaveAttribute(
    "href",
    "/cv/Casper_Hildebrand_CV_NL.pdf"
  );
  unmount();

  localStorage.setItem("lang", "nl");
  render(<App />);
  const downloadNl = screen.getByRole("link", { name: /^download pdf$/i });
  expect(downloadNl).toHaveAttribute("href", "/cv/Casper_Hildebrand_CV_NL.pdf");
  expect(screen.getByRole("link", { name: /engelse versie/i })).toHaveAttribute(
    "href",
    "/cv/Casper_Hildebrand_CV.pdf"
  );
  localStorage.setItem("lang", "en");
});

test("renders primary navigation header with candidate branding and accessible routes", () => {
  render(<App />);
  const mainNav = screen.getByRole("navigation", { name: /main navigation/i });
  expect(mainNav).toBeInTheDocument();

  const overviewLinks = screen.getAllByRole("link", { name: /overview|overzicht/i });
  expect(overviewLinks.length).toBeGreaterThan(0);

  const cvLinks = screen.getAllByRole("link", { name: /cv/i });
  expect(cvLinks.length).toBeGreaterThan(0);

  const workLinks = screen.getAllByRole("link", { name: /work|werk/i });
  expect(workLinks.length).toBeGreaterThan(0);

  const eduLinks = screen.getAllByRole("link", { name: /education|opleiding/i });
  expect(eduLinks.length).toBeGreaterThan(0);

  const nameLink = screen.getByRole("link", { name: /casper hildebrand/i });
  expect(nameLink).toBeInTheDocument();
});

test("on a phone the menu starts closed and opens to every route and preference", () => {
  localStorage.setItem("lang", "en");
  window.history.pushState({}, "", "/");
  const { container } = render(<App />);
  const menu = screen.getByRole("button", { name: "Menu" });
  const panel = container.querySelector(`#${menu.getAttribute("aria-controls") ?? "missing"}`);
  assert.exists(panel);
  expect(menu).toHaveAttribute("aria-expanded", "false");
  expect(panel).toHaveAttribute("data-open", "false");
  fireEvent.click(menu);
  expect(menu).toHaveAttribute("aria-expanded", "true");
  expect(menu).toHaveAccessibleName("Close");
  expect(panel).toHaveAttribute("data-open", "true");
  expect([...panel.querySelectorAll("nav a")].map((a) => a.textContent)).toEqual(["Overview", "Work", "Education", "CV"]);
  expect(panel.querySelector("a[data-external-link]")).toHaveAttribute("href", "https://blog.cashil.dev");
  expect(panel.querySelectorAll("button")).toHaveLength(2);
  expect(container.querySelectorAll("header [aria-expanded]")).toHaveLength(1);
});

test("Escape closes the menu and puts focus back on its button", () => {
  window.history.pushState({}, "", "/");
  render(<App />);
  const menu = screen.getByRole("button", { name: "Menu" });
  fireEvent.click(menu);
  const work = screen.getAllByRole("link", { name: "Work" })[0];
  assert.exists(work);
  work.focus();
  fireEvent.keyDown(work, { key: "Escape" });
  expect(menu).toHaveAttribute("aria-expanded", "false");
  expect(document.activeElement).toBe(menu);
  fireEvent.keyDown(menu, { key: "Enter" });
  expect(menu).toHaveAttribute("aria-expanded", "false");
});

test("following a link closes the menu, and the menu speaks Dutch on the Dutch site", () => {
  localStorage.setItem("lang", "nl");
  window.history.pushState({}, "", "/");
  render(<App />);
  const menu = screen.getByRole("button", { name: "Menu" });
  fireEvent.click(menu);
  expect(menu).toHaveAccessibleName("Sluiten");
  const work = screen.getAllByRole("link", { name: "Werk" })[0];
  assert.exists(work);
  fireEvent.click(work);
  expect(menu).toHaveAttribute("aria-expanded", "false");
  expect(menu).toHaveAccessibleName("Menu");
  localStorage.setItem("lang", "en");
  window.history.pushState({}, "", "/");
});

test("the page bar holds only this site's pages; the blog sits apart, marked as another site", () => {
  localStorage.setItem("lang", "en");
  const { container } = render(<App />);
  const links = [...container.querySelectorAll("header nav ul a")];
  expect(links.map((a) => a.textContent)).toEqual(["Overview", "Work", "Education", "CV"]);
  const blog = container.querySelector("header a[data-external-link]");
  assert.exists(blog);
  expect(blog.closest("nav")).toBeNull();
  expect(blog).toHaveAttribute("href", "https://blog.cashil.dev");
  expect(blog).toHaveAccessibleName("Blog (another site)");
  expect(blog.querySelector("svg[aria-hidden='true']")).not.toBeNull();
});

test("home page keeps hobbies plain and shows no stack counters", () => {
  localStorage.setItem("lang", "en");
  window.history.pushState({}, "", "/");
  const { container } = render(<App />);

  expect(screen.getByText(/bass guitar and chess/i)).toBeInTheDocument();
  expect(container.textContent).not.toMatch(/\d+\+\s*yrs/);
});

test("clicking the email address copies it and says so", async () => {
  const writeText = vi.fn<Clipboard["writeText"]>().mockResolvedValue(undefined);
  Object.assign(navigator, { clipboard: { writeText } });
  render(<App />);
  const [address] = screen.getAllByRole("button", { name: /hello@cashil\.dev/ });
  assert.exists(address);
  fireEvent.click(address);
  expect(writeText).toHaveBeenCalledWith("hello@cashil.dev");
  expect((await screen.findAllByRole("status")).some((s) => s.textContent === translations.en.contact.copied)).toBe(true);
});

test("the email button is named by what it shows: the address and the hint, not the hidden \"Copied\"", () => {
  localStorage.setItem("lang", "en");
  window.history.pushState({}, "", "/");
  render(<App />);
  expect(screen.getAllByRole("button", { name: "hello@cashil.dev Copy" }).length).toBeGreaterThan(0);
});

test("the teaching role links to the lessons site", () => {
  window.history.pushState({}, "", "/work-experience");
  render(<App />);
  const links = screen.getAllByRole("link", { name: /lessons, free online/i });
  expect(links[0]).toHaveAttribute("href", "https://informatica.cashil.dev");
});


test("the projects page stands apart from the page bar, with its own title", () => {
  localStorage.setItem("lang", "nl");
  window.history.pushState({}, "", "/projects");
  const { container, unmount } = render(<App />);
  expect([...container.querySelectorAll("header nav a")].map((a) => a.textContent)).not.toContain("Projecten");
  expect(screen.getByRole("heading", { level: 1, name: "Projecten" })).toBeInTheDocument();
  expect(container.querySelector("[data-nav-pill]")).toBeNull();
  expect(document.title).toBe(translations.nl.meta.projects);
  unmount();
  localStorage.setItem("lang", "en");
  window.history.pushState({}, "", "/");
});

test.each([
  ["en", "Cloudflare’s data processing terms", "https://www.cloudflare.com/cloudflare-customer-dpa/", "https://www.autoriteitpersoonsgegevens.nl/en"],
  ["nl", "Verwerkersvoorwaarden van Cloudflare", "https://www.cloudflare.com/nl-nl/cloudflare-customer-dpa/", "https://www.autoriteitpersoonsgegevens.nl"],
])("the privacy page in %s links to Cloudflare's terms and the privacy authority in that language", (language, terms, termsUrl, authorityUrl) => {
  localStorage.setItem("lang", language);
  window.history.pushState({}, "", "/privacy");
  const { unmount } = render(<App />);
  expect(screen.getByRole("link", { name: terms })).toHaveAttribute("href", termsUrl);
  expect(screen.getByRole("link", { name: "Autoriteit Persoonsgegevens" })).toHaveAttribute("href", authorityUrl);
  unmount();
  localStorage.setItem("lang", "en");
  window.history.pushState({}, "", "/");
});

test("the footer leads to a privacy page that names the counter and the cookie, in both languages", () => {
  for (const language of ["en", "nl"] as const) {
    localStorage.setItem("lang", language);
    window.history.pushState({}, "", "/");
    const { container, unmount } = render(<App />);
    fireEvent.click(screen.getByRole("link", { name: "Privacy" }));
    expect(screen.getByRole("heading", { level: 1, name: translations[language].privacy.title })).toBeInTheDocument();
    expect(container.textContent).toContain("Cloudflare Web Analytics");
    expect(container.textContent).toContain("cf_clearance");
    expect(screen.getByRole("link", { name: "Autoriteit Persoonsgegevens" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "hello@cashil.dev" })).toHaveAttribute("href", "mailto:hello@cashil.dev");
    expect(screen.queryByRole("heading", { name: translations[language].contact.heading })).toBeNull();
    unmount();
  }
  localStorage.setItem("lang", "en");
  window.history.pushState({}, "", "/");
});
