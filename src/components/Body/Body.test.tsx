import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { assert } from "vitest";
import { LanguageProvider } from "../../context/LanguageContext";
import { Link, Router } from "../../platform/router";
import { ROUTES, drag, endDrag, startDrag } from "../common/pager";
import { translations } from "../../i18n/translations";
import Body from "./Body";

function openAt(path: string) {
  window.history.replaceState({}, "", path);
  const { container } = render(
    <LanguageProvider>
      <Router>
        <Link to="/cv">CV</Link>
        <Body />
      </Router>
    </LanguageProvider>,
  );
  const pages = () => [...container.querySelectorAll("[data-page]")];
  return {
    routes: () => pages().map((page) => page.getAttribute("data-page")),
    active: () => container.querySelector('[data-slot="active"]')?.getAttribute("data-page"),
  };
}

test("a visit starts with only the page that was asked for", () => {
  const body = openAt("/education");
  expect(body.routes()).toEqual(["/education"]);
  expect(body.active()).toBe("/education");
});

test.each(["pointerMove", "pointerDown", "touchStart", "keyDown"] as const)(
  "the pages next to it are ready to swipe to after the first %s",
  (input) => {
    const body = openAt("/education");
    fireEvent[input](window);
    expect(body.routes()).toEqual(ROUTES);
    expect(body.active()).toBe("/education");
  },
);

test("following a link before any other input shows the new page", async () => {
  const body = openAt("/education");
  fireEvent.click(screen.getByRole("link", { name: "CV" }));
  expect(body.routes()).toEqual(ROUTES);
  await waitFor(() => expect(body.active()).toBe("/cv"));
  expect(document.title).toBe(translations.en.meta.cv);
});

test("dragging to the next page changes the address and the title", async () => {
  const body = openAt("/education");
  fireEvent.pointerDown(window);
  const start = startDrag();
  assert.exists(start);
  drag(-start.width, start.width);
  act(() => endDrag(0));
  expect(window.location.pathname).toBe("/cv");
  expect(body.active()).toBe("/cv");
  await waitFor(() => expect(document.title).toBe(translations.en.meta.cv));
});

test("the browser leaves the scroll position to the pager", () => {
  window.history.scrollRestoration = "auto";
  openAt("/");
  expect(window.history.scrollRestoration).toBe("manual");
});
