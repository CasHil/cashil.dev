import { ReactNode, useEffect, useRef } from "react";
import { drag, endDrag, grab, letGo, startDrag } from "./pager";

interface SwipeNavigationWrapperProps {
  children: ReactNode;
}

type Mode = "idle" | "pending" | "horizontal" | "ignored";

// A swipe drags the row of pages one to one, so the next page is on screen
// from the first pixel. It never has to wait: a finger that lands while the
// row is still sliding stops it on the spot and can send it either way. The
// moving itself is in pager.ts; this file only reads the finger.
export default function SwipeNavigationWrapper({ children }: SwipeNavigationWrapperProps) {
  const wrapper = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = wrapper.current;
    if (!el) return;

    const touch = {
      mode: "idle" as Mode,
      /** The row was moving when the finger landed, and is being held still. */
      caught: false,
      x: 0,
      y: 0,
      /** Where the row was when the drag began, and how wide a page is. */
      base: 0,
      width: 1,
      // The last two positions, for the speed at the moment the finger lifts.
      lastX: 0,
      lastTime: 0,
      speed: 0,
    };

    // The touch was not a sideways drag after all.
    const release = () => {
      if (touch.caught) letGo();
      touch.caught = false;
    };

    const onStart = (event: TouchEvent) => {
      const target = event.target as HTMLElement | null;
      const startX = event.touches[0].clientX;
      // One finger only, and never inside something that scrolls sideways
      // itself. Not when the visitor has zoomed in, because then a sideways
      // drag is how they read. Not from the screen edge, which is the
      // browser's own back gesture.
      if (
        event.touches.length !== 1 ||
        (window.visualViewport?.scale ?? 1) > 1.01 ||
        startX < 20 ||
        startX > window.innerWidth - 20 ||
        target?.closest("[data-swipe-ignore], [data-carousel], .overflow-x-auto, pre, code")
      ) {
        if (touch.mode === "horizontal") endDrag(0);
        else release();
        touch.mode = "ignored";
        return;
      }
      touch.mode = "pending";
      touch.caught = grab();
      touch.x = touch.lastX = startX;
      touch.y = event.touches[0].clientY;
      touch.lastTime = event.timeStamp;
      touch.speed = 0;
    };

    const onMove = (event: TouchEvent) => {
      if (touch.mode === "idle" || touch.mode === "ignored") return;

      const x = event.touches[0].clientX;

      if (touch.mode === "pending") {
        const dx = x - touch.x;
        const dy = event.touches[0].clientY - touch.y;
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        // Up and down is the browser's. So is a touch it has already started
        // scrolling with and will not let go of: dragging the row as well
        // would leave the pages out of line.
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
        // The drag starts here, not where the finger landed, so the row does
        // not jump by the few pixels it took to tell which way the finger goes.
        touch.x = x;
      }

      // The page is ours now: the browser must not scroll it at the same time.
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
      // A finger that stood still before it lifted is not a flick.
      endDrag(event.timeStamp - touch.lastTime > 80 ? 0 : touch.speed);
    };

    const onCancel = () => {
      if (touch.mode === "horizontal") endDrag(0);
      else release();
      touch.mode = "idle";
    };

    // Sideways drags are ours, so the browser only pans up and down. Zoomed
    // in, the visitor needs to pan every way, so then it gets everything back.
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

  return (
    <div ref={wrapper} className="w-full">
      {children}
    </div>
  );
}
