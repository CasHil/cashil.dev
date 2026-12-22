import { type RefObject, useEffect, useRef } from "react";
import { drag, endDrag, grab, letGo, startDrag } from "../components/common/pager";

type Mode = "pending" | "horizontal" | null;

interface SwipeGesture {
  mode: Mode;
  caught: boolean;
  x: number;
  y: number;
  base: number;
  width: number;
  lastX: number;
  lastTime: number;
  speed: number;
}

const EDGE = 20;
const SLOP = 8;
const HOLD_MS = 80;

function atRest(): SwipeGesture {
  // Stryker disable next-line ObjectLiteral: a touch start sets every field that is read before this is
  return { mode: null, caught: false, x: 0, y: 0, base: 0, width: 1, lastX: 0, lastTime: 0, speed: 0 };
}

function zoomedIn() {
  return (window.visualViewport?.scale ?? 1) > 1.01;
}

function belongsToBrowser(point: Touch, target: EventTarget | null) {
  const nearEdge = point.clientX < EDGE || point.clientX > window.innerWidth - EDGE;
  const ignored = "[data-swipe-ignore], [data-carousel], .overflow-x-auto, pre, code";
  return nearEdge || zoomedIn() || (target instanceof Element && target.closest(ignored) !== null);
}

function release(touch: SwipeGesture) {
  if (touch.caught) letGo();
  touch.caught = false;
}

function cancel(touch: SwipeGesture) {
  if (touch.mode === "horizontal") endDrag(0);
  else release(touch);
  touch.mode = null;
}

function start(touch: SwipeGesture, event: TouchEvent) {
  const [point, other] = event.touches;
  if (!point || other || belongsToBrowser(point, event.target)) {
    cancel(touch);
    return;
  }
  touch.mode = "pending";
  touch.caught = grab();
  touch.x = touch.lastX = point.clientX;
  touch.y = point.clientY;
  touch.lastTime = event.timeStamp;
  touch.speed = 0;
}

function pickDirection(touch: SwipeGesture, point: Touch, cancelable: boolean) {
  const dx = Math.abs(point.clientX - touch.x);
  const dy = Math.abs(point.clientY - touch.y);
  if (dx < SLOP && dy < SLOP) return;
  const row = dx < dy * 1.2 || !cancelable ? null : startDrag();
  if (!row) {
    cancel(touch);
    return;
  }
  touch.mode = "horizontal";
  touch.caught = false;
  touch.base = row.x;
  touch.width = row.width;
  touch.x = point.clientX;
}

function measureSpeed(touch: SwipeGesture, x: number, time: number) {
  if (time <= touch.lastTime) return;
  touch.speed = (x - touch.lastX) / (time - touch.lastTime);
  touch.lastX = x;
  touch.lastTime = time;
}

function move(touch: SwipeGesture, event: TouchEvent) {
  const [point] = event.touches;
  if (!point) return;
  if (touch.mode === "pending") pickDirection(touch, point, event.cancelable);
  if (touch.mode !== "horizontal") return;

  if (event.cancelable) event.preventDefault();
  measureSpeed(touch, point.clientX, event.timeStamp);
  drag(touch.base + point.clientX - touch.x, touch.width);
}

function end(touch: SwipeGesture, event: TouchEvent) {
  const wasHorizontal = touch.mode === "horizontal";
  touch.mode = null;
  if (!wasHorizontal) {
    release(touch);
    return;
  }
  endDrag(event.timeStamp - touch.lastTime > HOLD_MS ? 0 : touch.speed);
}

function followZoom(el: HTMLElement) {
  const viewport = window.visualViewport;
  const setTouchAction = () => {
    el.style.touchAction = zoomedIn() ? "" : "pan-y pinch-zoom";
  };
  setTouchAction();
  viewport?.addEventListener("resize", setTouchAction);
  return () => viewport?.removeEventListener("resize", setTouchAction);
}

function followSwipes(el: HTMLElement) {
  const touch = atRest();
  const onStart = (event: TouchEvent) => start(touch, event);
  const onMove = (event: TouchEvent) => move(touch, event);
  const onEnd = (event: TouchEvent) => end(touch, event);
  const onCancel = () => cancel(touch);

  el.addEventListener("touchstart", onStart, { passive: true });
  el.addEventListener("touchmove", onMove, { passive: false });
  el.addEventListener("touchend", onEnd);
  el.addEventListener("touchcancel", onCancel);
  return () => {
    el.removeEventListener("touchstart", onStart);
    el.removeEventListener("touchmove", onMove);
    el.removeEventListener("touchend", onEnd);
    el.removeEventListener("touchcancel", onCancel);
  };
}

export function useSwipeNavigation(): RefObject<HTMLDivElement> {
  const wrapper = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = wrapper.current;
    // Stryker disable next-line ConditionalExpression: the wrapper is always on the page when this effect runs
    if (!el) return undefined;
    const stopZoom = followZoom(el);
    const stopSwipes = followSwipes(el);
    return () => {
      stopZoom();
      stopSwipes();
    };
  }, []);

  return wrapper;
}
