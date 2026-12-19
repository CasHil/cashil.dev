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

const slot = (route: string) =>
  document.querySelector<HTMLElement>(`[data-page="${route}"]`)?.dataset.slot;
const slots = () => ROUTES.map(slot);
const pillAt = () =>
  Number(document.querySelector<HTMLElement>("[data-nav-pill]")?.style.getPropertyValue("--pos"));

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
      const page = document.querySelector<HTMLElement>(`[data-page="${route}"]`)!;
      const active = route === ROUTES[1];
      expect(page.hasAttribute("inert")).toBe(!active);
      expect(page.getAttribute("aria-hidden")).toBe(active ? null : "true");
    }
  });

  test("going to another page ends with that page active and the pill on it", () => {
    sync(0);
    sync(2);
    expect(slot(ROUTES[2])).toBe("right");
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
    const navigate = vi.fn<(path: string) => void>();
    setNavigate(navigate);
    window.history.pushState({}, "", ROUTES[0]);
    sync(0);

    const start = startDrag();
    expect(start).not.toBeNull();
    drag(-0.6 * start!.width, start!.width);
    endDrag(0);
    vi.runAllTimers();

    expect(navigate).toHaveBeenCalledWith("/work-experience");
    expect(slot(ROUTES[1])).toBe("active");
  });

  test("a short drag glides back and leaves the URL alone", () => {
    const navigate = vi.fn<(path: string) => void>();
    setNavigate(navigate);
    window.history.pushState({}, "", ROUTES[1]);
    sync(1);

    const start = startDrag()!;
    drag(-0.1 * start.width, start.width);
    endDrag(0);
    vi.runAllTimers();

    expect(navigate).not.toHaveBeenCalled();
    expect(slot(ROUTES[1])).toBe("active");
  });

  test("a flick goes the way it was flicked, however short", () => {
    const navigate = vi.fn<(path: string) => void>();
    setNavigate(navigate);
    window.history.pushState({}, "", ROUTES[1]);
    sync(1);

    const start = startDrag()!;
    drag(0.05 * start.width, start.width);
    endDrag(1);
    vi.runAllTimers();

    expect(navigate).toHaveBeenCalledWith("/");
  });

  test("there is nothing to drag to before the first page", () => {
    const navigate = vi.fn<(path: string) => void>();
    setNavigate(navigate);
    window.history.pushState({}, "", ROUTES[0]);
    sync(0);

    const start = startDrag()!;
    drag(start.width, start.width);
    endDrag(1);
    vi.runAllTimers();

    expect(navigate).not.toHaveBeenCalled();
    expect(slot(ROUTES[0])).toBe("active");
  });

  test("the URL does not move the row while a finger holds it", () => {
    sync(0);
    startDrag();
    sync(3);
    expect(slot(ROUTES[0])).toBe("active");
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
