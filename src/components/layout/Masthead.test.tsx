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
  const rows = [...container.querySelectorAll("#site-menu a, #site-menu button")];
  expect(rows).toHaveLength(7);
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

test("the menu icon turns into a cross, and the theme row shows the icon of the theme it switches to", () => {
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
