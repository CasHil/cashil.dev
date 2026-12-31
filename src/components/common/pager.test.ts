import { assert } from "vitest";
import {
  ROUTES,
  drag,
  endDrag,
  endsWithContact,
  grab,
  letGo,
  reset,
  routeIndex,
  setNavigate,
  startDrag,
  sync,
} from "./pager";

test.each([
  ["/", true],
  ["/projects", true],
  ["/cv", false],
  ["/privacy", false],
  [undefined, false],
])("%s ends with the contact block: %s", (path, expected) => {
  expect(endsWithContact(path)).toBe(expected);
});

function build(pages = ROUTES) {
  document.body.innerHTML = `
    <div data-nav-pill></div>
    <main tabindex="-1"><div data-pager-track>${pages
      .map((route) => `<div data-page="${route}"><a href="#">link</a></div>`)
      .join("")}</div></main>`;
}

const pageAt = (index: number) => document.querySelector<HTMLElement>(`[data-page="${ROUTES[index]}"]`);
const slot = (index: number) => pageAt(index)?.dataset["slot"];
const slots = () => ROUTES.map((_, index) => slot(index));
const pillAt = () =>
  Number(document.querySelector<HTMLElement>("[data-nav-pill]")?.style.getPropertyValue("--pos"));

const pillStyle = (property: string) =>
  document.querySelector<HTMLElement>("[data-nav-pill]")?.style.getPropertyValue(property);
const pillPosition = () => pillStyle("--pos");
const moveTime = () => pillStyle("--move-time");

const track = () => document.querySelector<HTMLElement>("[data-pager-track]");

function drawnAt(x: number) {
  const style = document.createElement("div").style;
  style.transform = `matrix(1, 0, 0, 1, ${x}, 0)`;
  vi.spyOn(window, "getComputedStyle").mockReturnValue(style);
}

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

function useFreshPager() {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    reset();
    build();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });
}

const scrolledTo = () => vi.mocked(window.scrollTo).mock.calls;

describe("the pager", () => {
  useFreshPager();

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

  test("a caught page that is let go without a drag finishes its move", () => {
    sync(0);
    sync(1);
    expect(grab()).toBe(true);
    letGo();
    vi.runAllTimers();
    expect(slots()).toEqual(["left", "active", "right", "off"]);
    expect(pillAt()).toBe(1);
  });

  test("letting go of a row at rest, or before there is one, does nothing", () => {
    letGo();
    sync(1);
    letGo();
    expect(slots()).toEqual(["left", "active", "right", "off"]);
    document.body.innerHTML = "";
    expect(letGo).not.toThrow();
  });

  test("letting go of a row that is already on its way doesn't restart it", () => {
    sync(0);
    sync(1);
    vi.advanceTimersByTime(500);
    letGo();
    vi.advanceTimersByTime(300);
    expect(slot(1)).toBe("active");
  });

  test.each([
    { name: "a third to the left", from: 1, share: -0.31, speed: 0, to: 2, opened: [["/education"]] },
    { name: "a third to the right", from: 1, share: 0.31, speed: 0, to: 0, opened: [["/"]] },
    { name: "just under a third to the left", from: 1, share: -0.3, speed: 0, to: 1, opened: [] },
    { name: "just under a third to the right", from: 1, share: 0.3, speed: 0, to: 1, opened: [] },
    { name: "a slow release to the left", from: 1, share: -0.1, speed: -0.35, to: 1, opened: [] },
    { name: "a fast release to the left", from: 1, share: -0.1, speed: -0.36, to: 2, opened: [["/education"]] },
    { name: "a fast release from the middle to the left", from: 1, share: 0, speed: -1, to: 2, opened: [["/education"]] },
    { name: "a fast release from the middle to the right", from: 1, share: 0, speed: 1, to: 0, opened: [["/"]] },
    { name: "dragged right, then flicked back left", from: 1, share: 0.6, speed: -1, to: 1, opened: [] },
    { name: "dragged left, then flicked back right", from: 1, share: -0.6, speed: 1, to: 1, opened: [] },
    { name: "flicked past the last page", from: 3, share: -0.1, speed: -1, to: 3, opened: [] },
    { name: "dragged past the last page", from: 3, share: -1, speed: 0, to: 3, opened: [] },
  ])("$name", ({ from, share, speed, to, opened }) => {
    const navigate = swipe(from, share, speed);
    expect(navigate.mock.calls).toEqual(opened);
    expect(slot(to)).toBe("active");
  });

  test.each([
    ["short of halfway", -0.49, 0],
    ["at halfway", -0.5, 1],
  ])("a jump to a far page from a row held %s leaves from the nearest page", (_name, share, nearest) => {
    sync(0);
    sync(1);
    drawnAt(share);
    expect(grab()).toBe(true);
    sync(3);
    expect(slot(nearest)).toBe("active");
    expect(slot(3)).toBe("right");
    vi.runAllTimers();
    expect(slots()).toEqual(["off", "off", "left", "active"]);
  });

  test.each([
    ["a flick past the last page", 3, -0.1, -1],
    ["a drag past the last page", 3, -1, 0],
    ["a flick before the first page", 0, 0.1, 1],
    ["a drag before the first page", 0, 1, 0],
  ])("%s sends the row straight back", (_name, from, share, speed) => {
    sync(from);
    const start = startDrag();
    assert.exists(start);
    drag((share * start.width) / 0.18, start.width);
    endDrag(speed);
    expect(track()?.style.transform).toBe("");
  });

  test("a page taken hold of past halfway is the active one, and the page it left keeps its scroll position", () => {
    vi.spyOn(window, "scrollY", "get").mockReturnValue(300);
    sync(0);
    sync(1);
    drawnAt(-0.6);
    expect(startDrag()?.x).toBeCloseTo(0.4);
    expect(slot(1)).toBe("active");
    endDrag(0);
    sync(0);
    vi.mocked(window.scrollTo).mockClear();
    vi.runAllTimers();
    expect(slot(0)).toBe("active");
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 300, behavior: "instant" });
  });

  test("a page taken hold of at exactly halfway to the right is the active one", () => {
    sync(1);
    sync(0);
    drawnAt(0.5);
    expect(startDrag()?.x).toBe(-0.5);
    expect(slot(0)).toBe("active");
    endDrag(0);
    vi.runAllTimers();
  });

  test("a jump to a far page opens it at the top, whatever its scroll position was before", () => {
    vi.spyOn(window, "scrollY", "get").mockReturnValue(300);
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(1000);
    sync(0);
    for (const next of [1, 2]) {
      sync(next);
      drawnAt(-800);
      startDrag();
      expect(slot(next)).toBe("active");
      endDrag(0);
    }
    drawnAt(0);
    sync(0);
    vi.mocked(window.scrollTo).mockClear();
    vi.runAllTimers();
    expect(slot(0)).toBe("active");
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: "instant" });
  });

  test("a move turned around past halfway goes straight back to the page it left", () => {
    sync(0);
    sync(1);
    drawnAt(-0.6);
    sync(0);
    expect(slot(0)).toBe("active");
    vi.runAllTimers();
  });

  test("a jump back to a far page comes in from the left", () => {
    sync(3);
    sync(0);
    expect(slot(0)).toBe("left");
    expect(track()?.style.transform).toBe("translate3d(1.0px, 0, 0)");
    vi.runAllTimers();
    expect(slots()).toEqual(["active", "right", "off", "off"]);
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

  describe("with a row 1000px wide", () => {
    beforeEach(() => {
      Object.defineProperty(track(), "offsetWidth", { configurable: true, value: 1000 });
    });

    test("the row is as wide as the page plus the gap between pages", () => {
      const style = document.createElement("div").style;
      style.paddingLeft = "10px";
      vi.spyOn(window, "getComputedStyle").mockReturnValue(style);
      sync(0);
      expect(startDrag()?.width).toBe(1020);
    });

    test("the pill sits between two pages as far as the finger has moved", () => {
      sync(1);
      drag(-250, 1000);
      expect(pillPosition()).toBe("1.2500");
      drag(500, 1000);
      expect(pillPosition()).toBe("0.5000");
    });

    test("the row follows the finger up to one page width and no further", () => {
      sync(1);
      drag(-400, 1000);
      expect(track()?.style.transform).toBe("translate3d(-400.0px, 0, 0)");
      drag(-2500, 1000);
      expect(track()?.style.transform).toBe("translate3d(-1000.0px, 0, 0)");
      drag(2500, 1000);
      expect(track()?.style.transform).toBe("translate3d(1000.0px, 0, 0)");
    });

    test("dragging past the first or last page resists", () => {
      sync(0);
      drag(100, 1000);
      expect(track()?.style.transform).toBe("translate3d(18.0px, 0, 0)");
      sync(3);
      vi.runAllTimers();
      drag(-100, 1000);
      expect(track()?.style.transform).toBe("translate3d(-18.0px, 0, 0)");
    });

    test("the pill stays on its page when there is no page to drag towards", () => {
      sync(3);
      drag(-100, 1000);
      expect(pillPosition()).toBe("3.0000");
      sync(0);
      vi.runAllTimers();
      drag(100, 1000);
      expect(pillPosition()).toBe("0.0000");
    });

    test("the pill covers the whole distance to a far page, not one step of it", () => {
      sync(0);
      sync(3);
      drawnAt(-250);
      expect(grab()).toBe(true);
      expect(pillPosition()).toBe("0.7500");
    });

    test("the pill covers the whole distance back to a far page, not one step of it", () => {
      sync(3);
      sync(0);
      drawnAt(250);
      expect(grab()).toBe(true);
      expect(pillPosition()).toBe("2.2500");
    });

    test("a move takes longer the further it goes, and its pill takes the same time", () => {
      sync(0);
      sync(1);
      expect(moveTime()).toBe("560ms");
      expect(track()?.style.transition).toBe("transform 560ms cubic-bezier(0.32, 0.72, 0, 1)");
      vi.runAllTimers();
      startDrag();
      drag(-100, 1000);
      endDrag(0);
      expect(moveTime()).toBe("254ms");
      expect(track()?.style.transition).toBe("transform 254ms cubic-bezier(0.32, 0.72, 0, 1)");
      vi.runAllTimers();
    });

    test("a move that never reports its end is finished 200ms after it should have ended", () => {
      sync(0);
      sync(1);
      vi.advanceTimersByTime(759);
      expect(moveTime()).toBe("560ms");
      vi.advanceTimersByTime(1);
      expect(moveTime()).toBe("0ms");
    });
  });

  test("a move ends when the row finishes its transform transition, and not for other properties", () => {
    sync(0);
    sync(1);
    const row = track();
    assert.exists(row);
    row.dispatchEvent(new Event("transitionend"));
    expect(slot(1)).not.toBe("active");
    const other = Object.assign(new Event("transitionend"), { propertyName: "opacity" });
    row.dispatchEvent(other);
    expect(slot(1)).not.toBe("active");
    const done = Object.assign(new Event("transitionend"), { propertyName: "transform" });
    row.dispatchEvent(done);
    expect(slot(1)).toBe("active");
  });

  test("a swipe away from a focused link hands focus to the page container", () => {
    const link = document.querySelector<HTMLElement>(`[data-page="${ROUTES[1]}"] a`);
    assert.exists(link);
    link.focus();
    expect(document.activeElement).toBe(link);
    swipe(1, 1, 0);
    expect(document.activeElement).toBe(document.querySelector("main"));
  });

  test("a browser without instant scrolling falls back to a plain scroll to the top", () => {
    const scrollTo = vi
      .spyOn(window, "scrollTo")
      .mockImplementationOnce(() => {
        throw new TypeError("no scroll options");
      })
      .mockImplementation(() => {});
    swipe(1, 1, 0);
    expect(scrollTo).toHaveBeenCalledWith(0, expect.any(Number));
    expect(document.documentElement.style.scrollBehavior).toBe("");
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
    expect(track()?.style.transform).toBe(held);
    vi.runAllTimers();
  });

  describe("a page outside the row, such as the projects", () => {
    beforeEach(() => window.history.replaceState(null, "", "/"));

    test("opens at the top, also when the page before it was scrolled", () => {
      sync(0);
      sync(-1);
      expect(scrolledTo()).toEqual([[{ top: 0, behavior: "instant" }]]);
    });

    test("gives the page before it back where it was left", () => {
      sync(-1);
      window.history.replaceState({ scroll: 1800 }, "", "/");
      const slotWhenScrolled = vi.fn<(slot: string | undefined) => void>();
      vi.mocked(window.scrollTo).mockImplementation(() => slotWhenScrolled(slot(0)));
      sync(0);
      expect(scrolledTo()).toEqual([[{ top: 1800, behavior: "instant" }]]);
      expect(slotWhenScrolled).toHaveBeenCalledWith("active");
    });

    test("opens in the middle of a move without the row coming back when that move would have ended", () => {
      sync(0);
      sync(1);
      sync(-1);
      expect(track()?.style.transform).toBe("");
      vi.runAllTimers();
      expect(slots()).toEqual(["off", "off", "off", "off"]);
    });

    test("takes the pill out of the menu, and the next page puts it back", () => {
      sync(1);
      sync(-1);
      expect(pillPosition()).toBe("");
      sync(2);
      expect(pillPosition()).toBe("2.0000");
    });

    test("leaves the pages beside the next one at their top, level with where that one is scrolled to", () => {
      const scrollY = vi.spyOn(window, "scrollY", "get").mockReturnValue(300);
      vi.mocked(window.scrollTo).mockImplementation(() => scrollY.mockReturnValue(1800));
      sync(0);
      sync(1);
      drawnAt(-0.6);
      startDrag();
      endDrag(0);
      sync(-1);
      scrollY.mockReturnValue(0);
      sync(1);
      expect(pageAt(0)?.style.transform).toBe("translate(0, 1800px)");
    });

    test.each([-1, 0])("leaves the scroll alone on a first visit, and when the other pages load (%s)", (index) => {
      sync(index);
      sync(index);
      expect(scrolledTo()).toEqual([]);
    });
  });
});

describe("the pager without a page row", () => {
  useFreshPager();
  beforeEach(() => {
    sync(0);
    sync(1);
  });

  test("nothing can be grabbed, dragged or opened", () => {
    document.body.innerHTML = "";
    expect(grab()).toBe(false);
    expect(startDrag()).toBeNull();
    expect(() => {
      sync(0);
      drag(10, 100);
      endDrag(1);
    }).not.toThrow();
  });

  test("a page that was let go of stays put", () => {
    expect(grab()).toBe(true);
    document.body.innerHTML = "";
    expect(() => letGo()).not.toThrow();
  });
});

describe("the pager before a page is open", () => {
  useFreshPager();

  test("a drag or a release does nothing until a page is open", () => {
    expect(startDrag()).toBeNull();
    drag(10, 100);
    const before = { transform: track()?.style.transform, transition: track()?.style.transition };
    endDrag(1);
    letGo();
    expect({ transform: track()?.style.transform, transition: track()?.style.transition }).toEqual(
      before,
    );
    expect(before.transform).not.toBe("");
    vi.runAllTimers();
    expect(slots()).toEqual([undefined, undefined, undefined, undefined]);
  });
});

test("the projects page is one of the site's pages, but not in the swipe row", async () => {
  vi.resetModules();
  const fresh = await import("./pager");
  expect(fresh.PAGES).toEqual(["/", "/work-experience", "/education", "/cv", "/projects", "/privacy"]);
  expect(fresh.pageIndex("/Projects//")).toBe(4);
  expect(fresh.routeIndex("/projects")).toBe(-1);
});

test("the first page of a visit keeps the scroll position the browser gave it", async () => {
  vi.resetModules();
  const fresh = await import("./pager");
  const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  build();
  fresh.sync(0);
  expect(slot(0)).toBe("active");
  expect(scrollTo).not.toHaveBeenCalled();
  scrollTo.mockRestore();
});
