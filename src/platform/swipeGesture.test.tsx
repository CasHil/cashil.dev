import { render } from "@testing-library/react";
import { drag, endDrag, grab, letGo, startDrag } from "../components/common/pager";
import { useSwipeNavigation } from "./useSwipeNavigation";

vi.mock("../components/common/pager");

type Point = { clientX: number; clientY: number };

function Row() {
  return (
    <div ref={useSwipeNavigation()} data-testid="row">
      <p>text</p>
      <pre>code</pre>
    </div>
  );
}

function setUp() {
  const { getByTestId, getByText, unmount } = render(<Row />);
  return { row: getByTestId("row"), text: getByText("text"), code: getByText("code"), unmount };
}

const at = (clientX: number, clientY = 300): Point[] => [{ clientX, clientY }];

const touchEvent = (type: string, touches: Point[], timeStamp: number, cancelable = true) =>
  Object.defineProperties(new Event(type, { bubbles: true, cancelable }), {
    touches: { value: touches },
    timeStamp: { value: timeStamp },
  });

const touch = (target: Element, ...[type, touches, time]: [string, Point[], number]) =>
  target.dispatchEvent(touchEvent(type, touches, time));

function scrollAlreadyStarted(target: Element, clientX: number) {
  const event = touchEvent("touchmove", at(clientX), 20, false);
  const prevent = vi.spyOn(event, "preventDefault");
  target.dispatchEvent(event);
  expect(prevent).not.toHaveBeenCalled();
}

function zoomTo(scale: number) {
  const viewport = Object.assign(new EventTarget(), { scale });
  vi.stubGlobal("visualViewport", viewport);
  return viewport;
}

beforeEach(() => {
  vi.mocked(startDrag).mockReturnValue({ x: 0, width: 400 });
  vi.mocked(grab).mockReturnValue(false);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

describe("which way a touch goes", () => {
  test.each([
    ["7px either way is not a move yet", 507, 307, 0],
    ["8px sideways is a swipe", 508, 300, 1],
    ["8px down is a scroll", 500, 308, 0],
    ["12 across for 10 down is still a swipe", 512, 310, 1],
    ["11 across for 10 down is a scroll", 511, 310, 0],
  ])("%s", (_name, x, y, swipes) => {
    const { text } = setUp();
    touch(text, "touchstart", at(500), 0);
    touch(text, "touchmove", at(x, y), 10);
    expect(startDrag).toHaveBeenCalledTimes(swipes);
  });

  test("a small first move can still become a swipe, a scroll can't", () => {
    const { text } = setUp();
    touch(text, "touchstart", at(500), 0);
    touch(text, "touchmove", at(505), 10);
    expect(startDrag).not.toHaveBeenCalled();
    touch(text, "touchmove", at(520), 20);
    expect(startDrag).toHaveBeenCalledTimes(1);
    touch(text, "touchstart", at(500), 30);
    touch(text, "touchmove", at(500, 308), 40);
    touch(text, "touchmove", at(600, 308), 50);
    expect(startDrag).toHaveBeenCalledTimes(1);
  });

  test("a scroll the browser already started is left alone", () => {
    const { text } = setUp();
    touch(text, "touchstart", at(500), 0);
    scrollAlreadyStarted(text, 400);
    expect(startDrag).not.toHaveBeenCalled();
  });
});

describe("a row under the finger", () => {
  test("follows from where it was, counted from the point where the swipe began", () => {
    vi.mocked(startDrag).mockReturnValue({ x: 30, width: 400 });
    const { text } = setUp();
    touch(text, "touchstart", at(500), 0);
    touch(text, "touchmove", at(480), 10);
    expect(drag).toHaveBeenLastCalledWith(30, 400);
    scrollAlreadyStarted(text, 450);
    expect(drag).toHaveBeenLastCalledWith(0, 400);
  });

  test("lets go at the speed of the last move", () => {
    const { text } = setUp();
    touch(text, "touchstart", at(500), 0);
    touch(text, "touchmove", at(480), 10);
    touch(text, "touchmove", at(440), 20);
    touch(text, "touchmove", at(100), 20);
    touch(text, "touchend", [], 100);
    expect(endDrag).toHaveBeenCalledWith(-4);
  });

  test("stands still when the finger rested for more than 80ms", () => {
    const { text } = setUp();
    touch(text, "touchstart", at(500), 0);
    touch(text, "touchmove", at(440), 20);
    touch(text, "touchend", [], 101);
    expect(endDrag).toHaveBeenCalledWith(0);
  });

  test.each([
    ["the browser takes the touch over", "touchcancel", []],
    ["a second finger lands", "touchstart", [...at(500), ...at(600)]],
  ])("goes back when %s", (_name, type, points) => {
    const { text } = setUp();
    touch(text, "touchstart", at(500), 0);
    touch(text, "touchmove", at(440), 20);
    touch(text, type, points, 30);
    expect(endDrag).toHaveBeenCalledExactlyOnceWith(0);
    touch(text, "touchmove", at(400), 40);
    touch(text, "touchend", [], 50);
    expect(drag).toHaveBeenCalledTimes(1);
    expect(endDrag).toHaveBeenCalledTimes(1);
  });
});

describe("a moving row caught by a finger", () => {
  test.each([
    ["a tap", "touchend", []],
    ["a scroll", "touchmove", at(500, 340)],
    ["a touch the browser takes over", "touchcancel", []],
  ])("moves on once, after %s", (_name, type, points) => {
    vi.mocked(grab).mockReturnValue(true);
    const { text } = setUp();
    touch(text, "touchstart", at(500), 0);
    expect(letGo).not.toHaveBeenCalled();
    touch(text, type, points, 10);
    expect(letGo).toHaveBeenCalledTimes(1);
    touch(text, "touchend", [], 20);
    expect(letGo).toHaveBeenCalledTimes(1);
  });

  test("is dragged from there, not let go", () => {
    vi.mocked(grab).mockReturnValue(true);
    const { text } = setUp();
    touch(text, "touchstart", at(500), 0);
    touch(text, "touchmove", at(440), 10);
    touch(text, "touchend", [], 20);
    touch(text, "touchcancel", [], 30);
    expect(endDrag).toHaveBeenCalledTimes(1);
    expect(letGo).not.toHaveBeenCalled();
  });

  test("a resting row isn't let go after a tap", () => {
    const { text } = setUp();
    touch(text, "touchcancel", [], 0);
    touch(text, "touchstart", at(500), 0);
    touch(text, "touchend", [], 10);
    expect(letGo).not.toHaveBeenCalled();
  });
});

describe("a page zoomed in", () => {
  test.each([
    [1.01, 1, "pan-y pinch-zoom"],
    [1.02, 0, ""],
  ])("at %d, %i touches page and touch-action is '%s'", (scale, grabs, touchAction) => {
    zoomTo(scale);
    const { row, text } = setUp();
    touch(text, "touchstart", at(500), 0);
    expect(grab).toHaveBeenCalledTimes(grabs);
    expect(row.style.touchAction).toBe(touchAction);
  });

  test("gets its panning back while zoomed, until the row is gone", () => {
    const viewport = zoomTo(1);
    const { row, unmount } = setUp();
    viewport.scale = 2;
    viewport.dispatchEvent(new Event("resize"));
    expect(row.style.touchAction).toBe("");
    unmount();
    viewport.scale = 1;
    viewport.dispatchEvent(new Event("resize"));
    expect(row.style.touchAction).toBe("");
  });

  test("a browser without a visual viewport swipes as usual", () => {
    vi.stubGlobal("visualViewport", null);
    const { row, text } = setUp();
    touch(text, "touchstart", at(500), 0);
    expect(grab).toHaveBeenCalledTimes(1);
    expect(row.style.touchAction).toBe("pan-y pinch-zoom");
  });
});

test("a touch on something that isn't an element still pages", () => {
  const { text } = setUp();
  const words = text.firstChild;
  words?.dispatchEvent(touchEvent("touchstart", at(500), 0));
  expect(grab).toHaveBeenCalledTimes(1);
});

test("nothing listens after the row is gone", () => {
  const { row, unmount } = setUp();
  const remove = vi.spyOn(row, "removeEventListener");
  unmount();
  expect(remove.mock.calls.map(([type]) => type)).toEqual(["touchstart", "touchmove", "touchend", "touchcancel"]);
  touch(row, "touchstart", at(500), 0);
  expect(grab).not.toHaveBeenCalled();
});

test("only the move listener may stop the browser from scrolling", () => {
  const add = vi.spyOn(HTMLElement.prototype, "addEventListener");
  setUp();
  const options = new Map(add.mock.calls.map(([type, , option]) => [type, option]));
  expect(options.get("touchstart")).toEqual({ passive: true });
  expect(options.get("touchmove")).toEqual({ passive: false });
});
