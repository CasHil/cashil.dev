import { ReactNode, useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  MOVE_CURVE,
  ROUTES,
  dragPill,
  routeIndex,
  trackOffset,
  levelPages,
  pageWidth,
  releasePill,
  track,
} from "./pager";

interface SwipeNavigationWrapperProps {
  children: ReactNode;
}

// How much the row gives at the first and last page, where there is nothing to go to.
const RESIST = 0.18;
const SETTLE_MS = 320;

type Mode = "idle" | "pending" | "horizontal" | "ignored";

// A swipe drags the row of pages one to one, so the next page is on screen
// from the first pixel, and the navigation pill travels along with it. Letting
// go past a quarter of the way, or with a flick, finishes the move; anything
// less glides back.
export default function SwipeNavigationWrapper({ children }: SwipeNavigationWrapperProps) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const wrapper = useRef<HTMLDivElement>(null);

  // The handlers are attached once; they read the latest values from here.
  const live = useRef({ index: routeIndex(pathname), navigate });
  live.current = { index: routeIndex(pathname), navigate };

  useEffect(() => {
    const el = wrapper.current;
    if (!el) return;

    const touch = {
      mode: "idle" as Mode,
      x: 0,
      y: 0,
      // Where the row was when the finger took it: not zero if it was still gliding back.
      base: 0,
      width: 1,
      // The last two positions, for the speed at the moment the finger lifts.
      lastX: 0,
      lastTime: 0,
      speed: 0,
    };

    const neighbour = (dx: number) => {
      const { index } = live.current;
      const next = index + (dx < 0 ? 1 : -1);
      return index >= 0 && next >= 0 && next < ROUTES.length ? next : -1;
    };

    const settle = () => {
      const row = track();
      if (row) {
        row.style.transition = `transform ${SETTLE_MS}ms ${MOVE_CURVE}`;
        row.style.transform = "";
        delete row.dataset.done;
        // Back at rest the row needs no layer of its own, and text is sharper without.
        window.setTimeout(() => {
          if (touch.mode !== "horizontal" && row.dataset.sliding === undefined) {
            row.style.willChange = "";
          }
        }, SETTLE_MS + 100);
      }
      releasePill(SETTLE_MS);
    };

    const onStart = (event: TouchEvent) => {
      const target = event.target as HTMLElement | null;
      const row = track();
      const startX = event.touches[0].clientX;
      // One finger only, and never inside something that scrolls sideways
      // itself. Not while a page is already sliding. Not when the visitor has
      // zoomed in, because then a sideways drag is how they read. Not from the
      // screen edge, which is the browser's own back gesture.
      if (
        event.touches.length !== 1 ||
        !row ||
        row.dataset.sliding !== undefined ||
        (window.visualViewport?.scale ?? 1) > 1.01 ||
        startX < 20 ||
        startX > window.innerWidth - 20 ||
        target?.closest("[data-swipe-ignore], [data-carousel], .overflow-x-auto, pre, code")
      ) {
        if (touch.mode === "horizontal") settle();
        touch.mode = "ignored";
        return;
      }
      touch.mode = "pending";
      touch.base = 0;
      touch.x = touch.lastX = startX;
      touch.y = event.touches[0].clientY;
      touch.lastTime = event.timeStamp;
      touch.speed = 0;
    };

    const onMove = (event: TouchEvent) => {
      if (touch.mode === "idle" || touch.mode === "ignored") return;
      const row = track();
      if (!row) return;

      const x = event.touches[0].clientX;
      const dx = touch.base + x - touch.x;
      const dy = event.touches[0].clientY - touch.y;

      if (touch.mode === "pending") {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        if (Math.abs(dx) < Math.abs(dy) * 1.2) {
          touch.mode = "ignored";
          return;
        }
        // The browser has already started scrolling and will not let go:
        // dragging the row as well would leave the pages out of line.
        if (!event.cancelable) {
          touch.mode = "ignored";
          return;
        }
        touch.mode = "horizontal";
        touch.base = trackOffset(row);
        touch.width = pageWidth(row);
        levelPages(row);
        row.style.willChange = "transform";
        row.style.transition = "none";
      }

      // The page is ours now: the browser must not scroll it at the same time.
      if (event.cancelable) event.preventDefault();

      if (event.timeStamp > touch.lastTime) {
        touch.speed = (x - touch.lastX) / (event.timeStamp - touch.lastTime);
        touch.lastX = x;
        touch.lastTime = event.timeStamp;
      }

      const open = neighbour(dx) >= 0;
      const offset = open ? Math.max(-touch.width, Math.min(touch.width, dx)) : dx * RESIST;
      row.style.transform = `translate3d(${offset.toFixed(1)}px, 0, 0)`;
      // Body reads this when it takes over, without having to measure anything.
      row.dataset.done = Math.min(1, Math.abs(offset) / touch.width).toFixed(3);
      dragPill(open ? -offset / touch.width : 0);
    };

    const onEnd = (event: TouchEvent) => {
      const wasHorizontal = touch.mode === "horizontal";
      touch.mode = "idle";
      if (!wasHorizontal) return;

      const dx = touch.base + event.changedTouches[0].clientX - touch.x;
      const next = neighbour(dx);
      const far = Math.abs(dx) > touch.width * 0.25;
      // A flick counts when it is still moving the way it was dragged.
      const flick = Math.abs(dx) > 24 && Math.abs(touch.speed) > 0.4 && touch.speed * dx > 0;

      if (next >= 0 && (far || flick)) {
        // Body takes over from where the row is now.
        live.current.navigate(ROUTES[next]);
      } else {
        settle();
      }
    };

    const onCancel = () => {
      if (touch.mode === "horizontal") settle();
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
