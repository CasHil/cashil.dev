import { assert } from "vitest";
import {
  ROUTES,
  drag,
  endDrag,
  grab,
  reset,
  routeIndex,
  setNavigate,
  startDrag,
  sync,
} from "./pager";


function build(pages = ROUTES) {
  document.body.innerHTML = `
    <div data-nav-pill></div>
    <main><div data-pager-track>${pages
      .map((route) => `<div data-page="${route}"><a href="#">link</a></div>`)
      .join("")}</div></main>`;
}

const slot = (index: number) =>
  document.querySelector<HTMLElement>(`[data-page="${ROUTES[index]}"]`)?.dataset["slot"];
const slots = () => ROUTES.map((_, index) => slot(index));
const pillAt = () =>
  Number(document.querySelector<HTMLElement>("[data-nav-pill]")?.style.getPropertyValue("--pos"));

function swipe(from: number, share: number, speed: number) {
  const navigate = vi.fn<(path: string) => void>();
  setNavigate(navigate);
  window.history.pushState({}, "", ROUTES[from]);
  sync(from);
  const start = startDrag();
  assert.exists(start);
  drag(share * start.width, start.width);
  endDrag(speed);
  vi.runAllTimers();
  return navigate;
}

describe("the pager", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    reset();
    build();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test("a path is the same page with a trailing slash or capitals", () => {
    expect(routeIndex("/")).toBe(0);
    expect(routeIndex("/cv/")).toBe(3);
    expect(routeIndex("/Education")).toBe(2);
    expect(routeIndex("/nothing")).toBe(-1);
  });

  test("the first page is put in place with its neighbour parked beside it", () => {
    sync(0);
    expect(slots()).toEqual(["active", "right", "off", "off"]);
    expect(pillAt()).toBe(0);
  });

  test("only the active page is open to the keyboard and screen readers", () => {
    sync(1);
    for (const route of ROUTES) {
      const page = document.querySelector<HTMLElement>(`[data-page="${route}"]`);
      assert.exists(page);
      const active = route === ROUTES[1];
      expect(page.hasAttribute("inert")).toBe(!active);
      expect(page.getAttribute("aria-hidden")).toBe(active ? null : "true");
    }
  });

  test("going to another page ends with that page active and the pill on it", () => {
    sync(0);
    sync(2);
    expect(slot(2)).toBe("right");
    vi.runAllTimers();
    expect(slots()).toEqual(["off", "left", "active", "right"]);
    expect(pillAt()).toBe(2);
  });

  test("a move can be turned around before it has finished", () => {
    sync(0);
    sync(1);
    sync(0);
    vi.runAllTimers();
    expect(slots()).toEqual(["active", "right", "off", "off"]);
  });

  test("a finger can catch a moving row, and not a resting one", () => {
    sync(0);
    expect(grab()).toBe(false);
    sync(1);
    expect(grab()).toBe(true);
  });

  test("a drag past the threshold goes to the next page and sets the URL", () => {
    const navigate = swipe(0, -0.6, 0);
    expect(navigate).toHaveBeenCalledWith("/work-experience");
    expect(slot(1)).toBe("active");
  });

  test("the next page opens at its own scroll position at once, without smooth scrolling", () => {
    swipe(0, -0.6, 0);
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: "instant" });
  });

  test("a short drag glides back and leaves the URL alone", () => {
    const navigate = swipe(1, -0.1, 0);
    expect(navigate).not.toHaveBeenCalled();
    expect(slot(1)).toBe("active");
  });

  test("a flick goes the way it was flicked, however short", () => {
    const navigate = swipe(1, 0.05, 1);
    expect(navigate).toHaveBeenCalledWith("/");
  });

  test("there is nothing to drag to before the first page", () => {
    const navigate = swipe(0, 1, 1);
    expect(navigate).not.toHaveBeenCalled();
    expect(slot(0)).toBe("active");
  });

  test("the URL does not move the row while a finger holds it", () => {
    sync(0);
    startDrag();
    sync(3);
    expect(slot(0)).toBe("active");
    endDrag(0);
    vi.runAllTimers();
  });

  test("a path outside the navigation shows no page", () => {
    sync(1);
    sync(-1);
    expect(slots()).toEqual(["off", "off", "off", "off"]);
  });

  test("the pill follows the finger without easing while a page is held", () => {
    sync(0);
    const pill = document.querySelector("[data-nav-pill]");
    const start = startDrag();
    assert.exists(start);
    drag(-0.2 * start.width, start.width);
    expect(pill?.getAttribute("data-dragging")).toBe("");
    endDrag(0);
    expect(pill?.hasAttribute("data-dragging")).toBe(false);
    vi.runAllTimers();
  });

  test.each([
    ["matrix(1, 0, 0, 1, -40, 0)", "translate3d(-40.0px, 0, 0)"],
    ["matrix3d(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -25, 0, 0, 1)", "translate3d(-25.0px, 0, 0)"],
  ])("a page caught mid-glide stays where it is drawn (%s)", (drawn, held) => {
    sync(0);
    sync(1);
    const style = document.createElement("div").style;
    style.transform = drawn;
    vi.spyOn(window, "getComputedStyle").mockReturnValue(style);
    expect(grab()).toBe(true);
    expect(document.querySelector<HTMLElement>("[data-pager-track]")?.style.transform).toBe(held);
    vi.runAllTimers();
  });
});

test("the projects page is one of the site's pages, but not in the swipe row", async () => {
  vi.resetModules();
  const fresh = await import("./pager");
  expect(fresh.PAGES).toEqual(["/", "/work-experience", "/education", "/cv", "/projects"]);
  expect(fresh.pageIndex("/Projects//")).toBe(4);
  expect(fresh.routeIndex("/projects")).toBe(-1);
});
