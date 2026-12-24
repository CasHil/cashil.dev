import { assert } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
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

test("on a phone every page is a row of at least 56px in the heading type", () => {
  const { container } = openOn("/");
  const rows = [...container.querySelectorAll("#site-menu nav a")];
  expect(rows).toHaveLength(4);
  for (const row of rows) {
    expect(row.className).toContain("max-md:min-h-[clamp(3.5rem,9dvh,4.75rem)]");
    expect(row.className).toContain("max-md:font-display");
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

test("the menu button names what it does next to its two lines, and the theme button shows the icon of the theme it switches to", () => {
  const { menu } = openOn("/");
  expect(menu.querySelectorAll(".menu-icon path")).toHaveLength(2);
  expect(menu).toHaveTextContent("Menu");
  fireEvent.click(menu);
  expect(menu).toHaveTextContent("Close");
  expect(menu.querySelector(".label-in")).toHaveTextContent("Close");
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
  expect([...settings.querySelectorAll("[data-phone-settings] button")].map(spoken)).toEqual(["EN, English", "NL, Nederlands", "Light", "Dark"]);
  expect([...settings.querySelectorAll(".max-md\\:hidden button")].map((b) => b.textContent)).toEqual(["Nederlands", "Dark theme"]);
  expect(settings.querySelectorAll("a")).toHaveLength(0);
  expect(container.querySelectorAll("#site-menu section")).toHaveLength(1);
  expect(settings.className).toContain("md:contents");
  expect(settings.querySelector("[data-phone-settings]")?.className).toContain("border-t");
  expect(settings.querySelector("p")?.className).toBe("sr-only");
});

test("the current page is marked with aria-current, which puts the sunflower tab behind its name", () => {
  const { menu } = openOn("/education");
  fireEvent.click(menu);
  const nav = screen.getByRole("navigation", { name: "Main navigation" });
  expect([...nav.querySelectorAll("a[aria-current=page] > .menu-name")].map((name) => name.textContent)).toEqual(["Education"]);
  expect(nav.querySelectorAll(".menu-row > a > .menu-name")).toHaveLength(4);
  window.history.pushState({}, "", "/");
});

test("after a tap on a page the menu waits for the tab to arrive; closed any other way it leaves at once", () => {
  const { menu, container } = openOn("/");
  const header = container.querySelector("header");
  const edge = container.querySelector("[data-menu-edge]");
  expect(header).toHaveAttribute("data-followed", "false");
  fireEvent.click(menu);
  expect(edge).toHaveAttribute("data-menu-edge", "true");
  fireEvent.click(within(screen.getByRole("navigation", { name: "Main navigation" })).getByRole("link", { name: "Work" }));
  expect(header).toHaveAttribute("data-followed", "true");
  expect(edge).toHaveAttribute("data-menu-edge", "false");
  fireEvent.click(menu);
  fireEvent.click(menu);
  expect(header).toHaveAttribute("data-followed", "false");
  window.history.pushState({}, "", "/");
});

test("the menu covers the page, so it closes when focus moves on to that page", () => {
  const { menu, container } = openOn("/");
  fireEvent.click(menu);
  const inside = container.querySelector("[data-phone-settings] button");
  assert.exists(inside);
  fireEvent.blur(menu, { relatedTarget: inside });
  fireEvent.blur(menu, { relatedTarget: null });
  expect(menu).toHaveAttribute("aria-expanded", "true");
  fireEvent.blur(inside, { relatedTarget: container.querySelector("main a") });
  expect(menu).toHaveAttribute("aria-expanded", "false");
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

const spoken = (b: Element) => b.getAttribute("aria-label");
const thumb = (group: HTMLElement) => group.querySelector("[data-thumb]")?.className ?? "";
const flags = () => [...screen.getByRole("group", { name: /Language|Taal/ }).querySelectorAll("button > svg[data-flag]")].map((f) => [f.getAttribute("data-flag"), f.getAttribute("class")?.includes("opacity-100"), f.getAttribute("class")?.includes("opacity-60"), f.childElementCount]);
const sunMark = () => screen.getByRole("group", { name: /Theme|Weergave/ }).querySelector("button > span")?.className;
const pressed = (group: HTMLElement) => [...group.querySelectorAll("button")].map((b) => [spoken(b), b.getAttribute("aria-pressed")]);

test("on a phone the menu sets language and theme with two segmented controls that show the current choice", () => {
  const { menu } = openOn("/");
  fireEvent.click(menu);
  const language = screen.getByRole("group", { name: "Language" });
  const theme = screen.getByRole("group", { name: "Theme" });
  expect(pressed(language)).toEqual([["EN, English", "true"], ["NL, Nederlands", "false"]]);
  expect(pressed(theme)).toEqual([["Light", "true"], ["Dark", "false"]]);
  for (const button of [...language.querySelectorAll("button"), ...theme.querySelectorAll("button")]) {
    expect(button.className).toContain("min-h-[48px]");
    expect(button.className).toContain("text-lg");
    expect(button.className).toContain(button.getAttribute("aria-pressed") === "true" ? "text-canvas" : "text-text-secondary");
  }
  expect(thumb(language).endsWith(" translate-x-0")).toBe(true);
  expect(thumb(language)).not.toContain("translate-x-full");
  expect(thumb(theme)).toContain("bg-text-primary");
  expect(thumb(theme)).toContain("motion-reduce:transition-none");
  expect(flags()).toEqual([["en", true, false, 5], ["nl", false, true, 3]]);
  expect(sunMark()).toBe("text-accent");
  const icons = [language, theme, ...theme.querySelectorAll("button")].map(pathOf);
  expect(icons.every((d) => d.length > 30)).toBe(true);
  expect(new Set(icons).size).toBe(4);
  expect([...language.querySelectorAll("button")].map((b) => b.getAttribute("lang"))).toEqual(["en", "nl"]);
  expect(language.firstElementChild).toHaveTextContent("Language");
  expect([...language.querySelectorAll("button")].map((b) => b.textContent)).toEqual(["EN", "NL"]);
  const dark = theme.querySelectorAll("button")[1];
  assert.exists(dark);
  fireEvent.click(dark);
  expect(document.documentElement.classList.contains("dark")).toBe(true);
  expect(pressed(screen.getByRole("group", { name: "Theme" }))).toEqual([["Light", "false"], ["Dark", "true"]]);
  expect(thumb(screen.getByRole("group", { name: "Theme" }))).toContain("translate-x-full");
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
  expect(pressed(screen.getByRole("group", { name: "Taal" }))).toEqual([["EN, English", "false"], ["NL, Nederlands", "true"]]);
  expect(flags()).toEqual([["en", false, true, 5], ["nl", true, false, 3]]);
  const english = screen.getByRole("group", { name: "Taal" }).querySelectorAll("button")[0];
  assert.exists(english);
  fireEvent.click(english);
  expect(screen.getByRole("group", { name: "Language" }).querySelectorAll("button")[0]).toHaveAttribute("aria-pressed", "true");
  localStorage.setItem("theme", "light");
});

test("the phone settings stay in place while the menu closes, and never show from 768px", () => {
  const { container } = openOn("/");
  expect(container.querySelector("[data-phone-settings]")?.className).toContain("md:hidden");
});
