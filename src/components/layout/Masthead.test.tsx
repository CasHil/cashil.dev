import { assert } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import App from "../../App";

function openOn(path: string) {
  localStorage.setItem("lang", "en");
  localStorage.setItem("theme", "light");
  window.history.pushState({}, "", path);
  const view = render(<App />);
  const menu = screen.getByRole("button", { name: "Menu" });
  return { ...view, menu };
}

const pathOf = (el: Element | null) => el?.querySelector("path")?.getAttribute("d") ?? "";

test("on a phone every menu row is at least 48px tall with 18px text", () => {
  const { container } = openOn("/");
  const rows = [...container.querySelectorAll("#site-menu a, #site-menu button")].filter((row) => !row.className.split(" ").includes("max-md:hidden"));
  expect(rows).toHaveLength(6);
  for (const row of rows) {
    expect(row.className).toContain("max-md:min-h-[48px]");
    expect(row.className).toContain("max-md:text-lg");
  }
  const theme = screen.getByRole("button", { name: "Switch to dark theme" });
  expect(theme.className).toContain("md:w-11");
  const menu = screen.getByRole("button", { name: "Menu" });
  expect(menu.className).toContain("md:hidden");
  expect(menu.className).toContain("min-h-[48px]");
});

test("following the link to the page you are on still closes the menu", () => {
  const { menu } = openOn("/");
  fireEvent.click(menu);
  const overview = screen.getAllByRole("link", { name: "Overview" })[0];
  assert.exists(overview);
  fireEvent.click(overview);
  expect(menu).toHaveAttribute("aria-expanded", "false");
});

test("the menu icon turns into a cross, and the theme button shows the icon of the theme it switches to", () => {
  const { menu } = openOn("/");
  const closedIcon = pathOf(menu);
  fireEvent.click(menu);
  expect(pathOf(menu)).not.toBe(closedIcon);
  expect([closedIcon, pathOf(menu)].every((d) => d.length > 10)).toBe(true);
  const toDark = screen.getByRole("button", { name: "Switch to dark theme" });
  const moon = pathOf(toDark);
  fireEvent.click(toDark);
  const sun = pathOf(screen.getByRole("button", { name: "Switch to light theme" }));
  expect([moon, sun].every((d) => d.length > 10)).toBe(true);
  expect(sun).not.toBe(moon);
  document.documentElement.classList.remove("dark");
  localStorage.setItem("theme", "light");
});

test("keys other than Escape leave the menu open, and a closed menu leaves Escape alone", () => {
  const { menu } = openOn("/");
  fireEvent.click(menu);
  fireEvent.keyDown(document, { key: "Enter" });
  expect(menu).toHaveAttribute("aria-expanded", "true");
  fireEvent.keyDown(document, { key: "Escape" });
  expect(menu).toHaveAttribute("aria-expanded", "false");
  const work = screen.getAllByRole("link", { name: "Work" })[0];
  assert.exists(work);
  work.focus();
  fireEvent.keyDown(document, { key: "Escape" });
  expect(document.activeElement).toBe(work);
});

test("on desktop the sunflower pill sits on the current page, over a copy of the four labels", () => {
  const { container } = openOn("/education");
  const pill = container.querySelector<HTMLElement>("[data-nav-pill]");
  assert.exists(pill);
  expect(pill.style.getPropertyValue("--at")).toBe("2");
  expect(pill.parentElement?.style.getPropertyValue("--count")).toBe("4");
  const labels = pill.querySelector<HTMLElement>(".nav-pill-labels");
  expect(labels?.style.width).toBe("400%");
  expect([...(labels?.children ?? [])].map((s) => s.textContent)).toEqual(["Overview", "Work", "Education", "CV"]);
  window.history.pushState({}, "", "/");
});

test("on the home page the pill sits on Overview", () => {
  const { container } = openOn("/");
  expect(container.querySelector<HTMLElement>("[data-nav-pill]")?.style.getPropertyValue("--at")).toBe("0");
});

test("the menu holds this site's pages and a settings group, and no link to another site: the blog is its own journey", () => {
  const { container, menu } = openOn("/");
  fireEvent.click(menu);
  const nav = screen.getByRole("navigation", { name: "Main navigation" });
  expect([...nav.querySelectorAll("a")].every((a) => a.getAttribute("href")?.startsWith("/"))).toBe(true);
  expect(nav.querySelectorAll("button, [data-external-link]")).toHaveLength(0);
  expect(screen.queryByRole("region", { name: "Other sites" })).toBeNull();
  const blog = container.querySelector("#site-menu a[data-external-link]");
  assert.exists(blog);
  expect(blog).toHaveAccessibleName("Blog (another site)");
  expect(blog.querySelector("svg[aria-hidden='true']")).not.toBeNull();
  expect(blog.className.split(" ")).toContain("max-md:hidden");
  const settings = screen.getByRole("region", { name: "Settings" });
  expect([...settings.querySelectorAll("[data-phone-settings] button")].map(spoken)).toEqual(["English", "Nederlands", "Light", "Dark"]);
  expect([...settings.querySelectorAll(".max-md\\:hidden button")].map((b) => b.textContent)).toEqual(["Nederlands", "Dark theme"]);
  expect(settings.querySelectorAll("a")).toHaveLength(0);
  expect(container.querySelectorAll("#site-menu section")).toHaveLength(1);
  expect(settings.className).toContain("md:contents");
  expect(settings.className).toContain("max-md:border-t");
  expect(settings.querySelector("p")?.className).toBe("sr-only");
  expect(settings.className).toContain("max-md:pb-1");
});

test("the current page is marked by weight and a quiet fill, with aria-current, and no decorative dot", () => {
  const { menu } = openOn("/education");
  fireEvent.click(menu);
  const nav = screen.getByRole("navigation", { name: "Main navigation" });
  const current = [...nav.querySelectorAll("a[aria-current=page]")];
  expect(current.map((a) => a.textContent)).toEqual(["Education"]);
  for (const link of nav.querySelectorAll("a")) {
    expect(link.className).toContain("max-md:aria-[current=page]:font-extrabold");
    expect(link.className).toContain("max-md:aria-[current=page]:bg-border-subtle");
    expect(link.className).not.toMatch(/before:|after:|bg-accent/);
  }
  window.history.pushState({}, "", "/");
});

test("the Dutch menu names its groups and settings in Dutch", () => {
  localStorage.setItem("lang", "nl");
  window.history.pushState({}, "", "/");
  render(<App />);
  fireEvent.click(screen.getByRole("button", { name: "Menu" }));
  expect(screen.queryByRole("region", { name: "Andere sites" })).toBeNull();
  const settings = screen.getByRole("region", { name: "Instellingen" });
  expect(screen.getByRole("group", { name: "Taal" })).toBeInTheDocument();
  const look = screen.getByRole("group", { name: "Weergave" });
  expect([...look.querySelectorAll("button")].map(spoken)).toEqual(["Licht", "Donker"]);
  expect([...settings.querySelectorAll(".max-md\\:hidden button")].map((b) => b.textContent)).toEqual(["English", "Donkere modus"]);
  fireEvent.click(screen.getByRole("button", { name: "Donkere modus aanzetten" }));
  expect(screen.getByRole("button", { name: "Lichte modus aanzetten" })).toHaveTextContent("Lichte modus");
  document.documentElement.classList.remove("dark");
  localStorage.setItem("theme", "light");
  localStorage.setItem("lang", "en");
});

const spoken = (b: Element) =>
  [...b.childNodes]
    .filter((n) => !(n instanceof Element && n.getAttribute("aria-hidden") === "true"))
    .map((n) => n.textContent)
    .join("");
const thumb = (group: HTMLElement) => group.querySelector("[data-thumb]")?.className ?? "";
const flags = () => [...screen.getByRole("group", { name: /Language|Taal/ }).querySelectorAll("button > svg[data-flag]")].map((f) => [f.getAttribute("data-flag"), f.getAttribute("class")?.includes("ring-accent"), f.getAttribute("class")?.includes("opacity-60"), f.childElementCount]);
const sunMark = () => screen.getByRole("group", { name: /Theme|Weergave/ }).querySelector("button > span")?.className;
const pressed = (group: HTMLElement) => [...group.querySelectorAll("button")].map((b) => [spoken(b), b.getAttribute("aria-pressed")]);

test("on a phone the menu sets language and theme with two segmented controls that show the current choice", () => {
  const { menu } = openOn("/");
  fireEvent.click(menu);
  const language = screen.getByRole("group", { name: "Language" });
  const theme = screen.getByRole("group", { name: "Theme" });
  expect(pressed(language)).toEqual([["English", "true"], ["Nederlands", "false"]]);
  expect(pressed(theme)).toEqual([["Light", "true"], ["Dark", "false"]]);
  for (const button of [...language.querySelectorAll("button"), ...theme.querySelectorAll("button")]) {
    expect(button.className).toContain("min-h-[48px]");
    expect(button.className).toContain("text-lg");
    expect(button.className).toContain(button.getAttribute("aria-pressed") === "true" ? "text-canvas" : "text-text-secondary");
  }
  expect(thumb(language).endsWith(" translate-x-0")).toBe(true);
  expect(thumb(language)).not.toContain("translate-x-[");
  expect(thumb(theme)).toContain("bg-text-primary");
  expect(thumb(theme)).toContain("motion-reduce:transition-none");
  expect(flags()).toEqual([["en", true, false, 5], ["nl", false, true, 3]]);
  expect(sunMark()).toBe("text-accent");
  const icons = [language.querySelector("legend"), theme.querySelector("legend"), ...theme.querySelectorAll("button")].map(pathOf);
  expect(icons.every((d) => d.length > 30)).toBe(true);
  expect(new Set(icons).size).toBe(4);
  expect([language.querySelector("legend svg"), theme.querySelector("button svg")].map((svg) => svg?.getAttribute("class"))).toEqual(["h-4 w-4", "h-5 w-5"]);
  expect([...language.querySelectorAll("button")].map((b) => b.getAttribute("lang"))).toEqual(["en", "nl"]);
  expect(language.querySelector("legend")).toHaveTextContent("Language");
  const dark = theme.querySelectorAll("button")[1];
  assert.exists(dark);
  fireEvent.click(dark);
  expect(document.documentElement.classList.contains("dark")).toBe(true);
  expect(pressed(screen.getByRole("group", { name: "Theme" }))).toEqual([["Light", "false"], ["Dark", "true"]]);
  expect(thumb(screen.getByRole("group", { name: "Theme" }))).toContain("translate-x-[calc(100%+0.25rem)]");
  expect(sunMark()).toBe("");
  fireEvent.click(dark);
  expect(document.documentElement.classList.contains("dark")).toBe(true);
  const light = screen.getByRole("group", { name: "Theme" }).querySelectorAll("button")[0];
  assert.exists(light);
  fireEvent.click(light);
  expect(document.documentElement.classList.contains("dark")).toBe(false);
  fireEvent.click(light);
  expect(document.documentElement.classList.contains("dark")).toBe(false);
  const dutch = screen.getByRole("group", { name: "Language" }).querySelectorAll("button")[1];
  assert.exists(dutch);
  fireEvent.click(dutch);
  expect(pressed(screen.getByRole("group", { name: "Taal" }))).toEqual([["English", "false"], ["Nederlands", "true"]]);
  expect(flags()).toEqual([["en", false, true, 5], ["nl", true, false, 3]]);
  const english = screen.getByRole("group", { name: "Taal" }).querySelectorAll("button")[0];
  assert.exists(english);
  fireEvent.click(english);
  expect(screen.getByRole("group", { name: "Language" }).querySelectorAll("button")[0]).toHaveAttribute("aria-pressed", "true");
  localStorage.setItem("theme", "light");
});

test("the segmented settings appear only while the menu is open", () => {
  const { menu, container } = openOn("/");
  expect(container.querySelector("[data-phone-settings]")).toBeNull();
  fireEvent.click(menu);
  expect(container.querySelector("[data-phone-settings]")?.className).toContain("md:hidden");
});
