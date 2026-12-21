import { type RefObject, useEffect, useRef } from "react";
import { drag, endDrag, grab, letGo, startDrag } from "../components/common/pager";

type Mode = "idle" | "pending" | "horizontal" | "ignored";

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

export function useSwipeNavigation(): RefObject<HTMLDivElement> {
  const wrapper = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = wrapper.current;
    if (!el) return undefined;

    const touch: SwipeGesture = {
      mode: "idle",
      caught: false,
      x: 0,
      y: 0,
      base: 0,
      width: 1,
      lastX: 0,
      lastTime: 0,
      speed: 0,
    };

    const release = () => {
      if (touch.caught) letGo();
      touch.caught = false;
    };

    const onStart = (event: TouchEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      const [point, other] = event.touches;
      if (
        !point ||
        other ||
        (window.visualViewport?.scale ?? 1) > 1.01 ||
        point.clientX < 20 ||
        point.clientX > window.innerWidth - 20 ||
        target?.closest("[data-swipe-ignore], [data-carousel], .overflow-x-auto, pre, code")
      ) {
        if (touch.mode === "horizontal") endDrag(0);
        else release();
        touch.mode = "ignored";
        return;
      }
      touch.mode = "pending";
      touch.caught = grab();
      touch.x = touch.lastX = point.clientX;
      touch.y = point.clientY;
      touch.lastTime = event.timeStamp;
      touch.speed = 0;
    };

    const onMove = (event: TouchEvent) => {
      const [point] = event.touches;
      if (touch.mode === "idle" || touch.mode === "ignored" || !point) return;

      const x = point.clientX;

      if (touch.mode === "pending") {
        const dx = x - touch.x;
        const dy = point.clientY - touch.y;
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        const start =
          Math.abs(dx) < Math.abs(dy) * 1.2 || !event.cancelable ? null : startDrag();
        if (!start) {
          touch.mode = "ignored";
          release();
          return;
        }
        touch.mode = "horizontal";
        touch.caught = false;
        touch.base = start.x;
        touch.width = start.width;
        touch.x = x;
      }

      if (event.cancelable) event.preventDefault();

      if (event.timeStamp > touch.lastTime) {
        touch.speed = (x - touch.lastX) / (event.timeStamp - touch.lastTime);
        touch.lastX = x;
        touch.lastTime = event.timeStamp;
      }

      drag(touch.base + x - touch.x, touch.width);
    };

    const onEnd = (event: TouchEvent) => {
      const wasHorizontal = touch.mode === "horizontal";
      touch.mode = "idle";
      if (!wasHorizontal) {
        release();
        return;
      }
      endDrag(event.timeStamp - touch.lastTime > 80 ? 0 : touch.speed);
    };

    const onCancel = () => {
      if (touch.mode === "horizontal") endDrag(0);
      else release();
      touch.mode = "idle";
    };

    const viewport = window.visualViewport;
    const setTouchAction = () => {
      el.style.touchAction = (viewport?.scale ?? 1) > 1.01 ? "" : "pan-y pinch-zoom";
    };
    setTouchAction();
    viewport?.addEventListener("resize", setTouchAction);

    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchmove", onMove, { passive: false });
    el.addEventListener("touchend", onEnd);
    el.addEventListener("touchcancel", onCancel);
    return () => {
      viewport?.removeEventListener("resize", setTouchAction);
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchmove", onMove);
      el.removeEventListener("touchend", onEnd);
      el.removeEventListener("touchcancel", onCancel);
    };
  }, []);

  return wrapper;
}
