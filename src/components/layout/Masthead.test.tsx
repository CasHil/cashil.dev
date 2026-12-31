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

const read = (el: Element) => [...el.querySelectorAll("span:not([aria-hidden])")].map((part) => part.textContent).join("");

const pathOf = (el: Element | null) => el?.querySelector("path")?.getAttribute("d") ?? "";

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
  expect(blog.className.split(" ")).toContain("max-lg:hidden");
  const settings = screen.getByRole("region", { name: "Settings" });
  expect([...settings.querySelectorAll("[data-phone-settings] button")].map(read)).toEqual(["Nederlands", "Dark theme"]);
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
  expect([...settings.querySelectorAll("button")].map(read)).toEqual(["English", "Donkere modus"]);
  expect(screen.getByRole("button", { name: "English" })).toHaveTextContent("EN");
  fireEvent.click(screen.getByRole("button", { name: "Donkere modus aanzetten" }));
  expect(screen.getByRole("button", { name: "Lichte modus aanzetten" })).toHaveTextContent("Lichte modus");
  document.documentElement.classList.remove("dark");
  localStorage.setItem("theme", "light");
  localStorage.setItem("lang", "en");
});

test("on a phone the menu ends with one line: the other language by name, and the theme a tap switches to", () => {
  const { container, menu } = openOn("/");
  fireEvent.click(menu);
  const settings = () => [...container.querySelectorAll("[data-phone-settings] button")];
  expect(settings().map(read)).toEqual(["Nederlands", "Dark theme"]);
  for (const button of settings()) {
    expect(button.className).toContain("min-h-[48px]");
    expect(button.className).toContain("text-lg");
  }
  const [dutch, dark] = settings();
  assert.exists(dutch);
  assert.exists(dark);
  expect(dutch).toHaveAttribute("lang", "nl");
  fireEvent.click(dark);
  expect(document.documentElement.classList.contains("dark")).toBe(true);
  expect(settings().map(read)).toEqual(["Nederlands", "Light theme"]);
  fireEvent.click(dutch);
  expect(settings().map(read)).toEqual(["English", "Lichte modus"]);
  expect(settings()[0]).toHaveAttribute("lang", "en");
  expect(menu).toHaveAttribute("aria-expanded", "true");
  document.documentElement.classList.remove("dark");
  localStorage.setItem("theme", "light");
  localStorage.setItem("lang", "en");
});

test("the phone settings hold the only language and theme buttons, laid out in the header from 768px", () => {
  const { container } = openOn("/");
  expect(container.querySelectorAll("#site-menu button")).toHaveLength(2);
  expect(container.querySelector("[data-phone-settings]")?.className).toContain("md:contents");
});
