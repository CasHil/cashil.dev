import { render } from "@testing-library/react";
import { assert } from "vitest";
import { ROUTES, reset, setNavigate, sync } from "../components/common/pager";
import { useSwipeNavigation } from "./useSwipeNavigation";

function Site() {
  const wrapper = useSwipeNavigation();
  return (
    <div ref={wrapper} data-testid="wrapper">
      <div data-nav-pill />
      <main>
        <div data-pager-track>
          {ROUTES.map((route) => (
            <div key={route} data-page={route}>
              <p>text</p>
              <pre>code</pre>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}

type Point = { clientX: number; clientY: number };

function touch(target: Element, type: string, touches: Point[], timeStamp: number) {
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperties(event, { touches: { value: touches }, timeStamp: { value: timeStamp } });
  target.dispatchEvent(event);
  return event;
}

const at = (clientX: number, clientY = 300): Point[] => [{ clientX, clientY }];

function page(from: number) {
  const navigate = vi.fn<(path: string) => void>((path) => window.history.pushState({}, "", path));
  const errors = vi.fn<() => void>();
  window.addEventListener("error", errors);
  render(<Site />);
  setNavigate(navigate);
  window.history.pushState({}, "", ROUTES[from]);
  sync(from);
  const text = document.querySelector(`[data-page="${ROUTES[from]}"] p`);
  assert.exists(text);
  return { navigate, errors, text };
}

function swipe(target: Element, fromX: number, toX: number) {
  touch(target, "touchstart", at(fromX), 0);
  touch(target, "touchmove", at(fromX + Math.sign(toX - fromX) * 20), 10);
  const move = touch(target, "touchmove", at(toX), 20);
  touch(target, "touchend", [], 30);
  vi.runAllTimers();
  return move;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  reset();
});

afterEach(() => {
  vi.useRealTimers();
});

test("a sideways swipe to the left opens the next page", () => {
  const { navigate, text } = page(0);
  const move = swipe(text, 500, 300);
  expect(move.defaultPrevented).toBe(true);
  expect(navigate).toHaveBeenCalledWith("/work-experience");
});

test("a sideways swipe to the right opens the page before", () => {
  const { navigate, text } = page(1);
  swipe(text, 300, 500);
  expect(navigate).toHaveBeenCalledWith("/");
});

test("a swipe may start at 20px from either edge", () => {
  const { navigate, text } = page(1);
  swipe(text, 20, 300);
  expect(navigate).toHaveBeenLastCalledWith("/");
  swipe(text, window.innerWidth - 20, 300);
  expect(navigate).toHaveBeenLastCalledWith("/work-experience");
});

test("a touch closer to an edge than 20px is left to the browser", () => {
  const { navigate, text } = page(1);
  expect(swipe(text, 19, 300).defaultPrevented).toBe(false);
  expect(swipe(text, window.innerWidth - 19, 300).defaultPrevented).toBe(false);
  expect(navigate).not.toHaveBeenCalled();
});

test("two fingers zoom or scroll and never page", () => {
  const { navigate, text } = page(0);
  touch(text, "touchstart", [...at(500), ...at(600)], 0);
  const move = touch(text, "touchmove", at(300), 10);
  touch(text, "touchend", [], 20);
  expect(move.defaultPrevented).toBe(false);
  expect(navigate).not.toHaveBeenCalled();
});

test("a mostly vertical move scrolls the page", () => {
  const { navigate, text } = page(0);
  touch(text, "touchstart", at(500, 300), 0);
  const move = touch(text, "touchmove", at(480, 340), 10);
  touch(text, "touchend", [], 20);
  expect(move.defaultPrevented).toBe(false);
  expect(navigate).not.toHaveBeenCalled();
});

test("a swipe that starts on code is left to the browser", () => {
  const { navigate } = page(0);
  const code = document.querySelector(`[data-page="/"] pre`);
  assert.exists(code);
  expect(swipe(code, 500, 300).defaultPrevented).toBe(false);
  expect(navigate).not.toHaveBeenCalled();
});

test("a move without a touch on the page does nothing", () => {
  const { navigate, text } = page(0);
  const move = touch(text, "touchmove", at(300), 10);
  expect(move.defaultPrevented).toBe(false);
  expect(navigate).not.toHaveBeenCalled();
});

test("touch events that carry no touch point are skipped without an error", () => {
  const { navigate, errors, text } = page(0);
  touch(text, "touchstart", [], 0);
  touch(text, "touchstart", at(500), 0);
  touch(text, "touchmove", [], 5);
  const move = swipe(text, 500, 300);
  expect(errors).not.toHaveBeenCalled();
  expect(move.defaultPrevented).toBe(true);
  expect(navigate).toHaveBeenCalledWith("/work-experience");
});
