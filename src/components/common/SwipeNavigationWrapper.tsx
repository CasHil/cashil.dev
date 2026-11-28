import { ReactNode, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";

interface SwipeNavigationWrapperProps {
  children: ReactNode;
}

/** The pages in navigation order. */
export const ROUTES = ["/", "/work-experience", "/education", "/cv"];

// How far the page follows the finger, as a share of the finger's travel.
const FOLLOW = 0.4;
// The same at the first and last page, where there is nothing to go to.
const RESIST = 0.12;

type Mode = "idle" | "pending" | "horizontal" | "ignored";

// A swipe is answered while it happens. The page follows the finger and
// fades, and the navigation pill travels towards the page you are heading
// for, so its label tells you where you will land. Both are written as CSS
// variables on <html>, so a moving finger never re-renders React.
function show(x: number, progress: number) {
  const root = document.documentElement;
  root.style.setProperty("--drag-x", `${x.toFixed(1)}px`);
  root.style.setProperty("--drag-fade", (1 - Math.abs(progress) * 0.5).toFixed(3));
  root.style.setProperty("--swipe", progress.toFixed(3));
}

function clear() {
  const root = document.documentElement;
  root.style.removeProperty("--drag-x");
  root.style.removeProperty("--drag-fade");
  root.style.removeProperty("--swipe");
}

const settleTimer: { id?: number } = {};

/**
 * Ends a swipe the moment the new page is in the document. The leaving page
 * has copied the drag by then. This has to run before anything that makes the
 * browser compute styles (such as scrolling), or the pill is drawn for one
 * frame at the new page plus the old drag and jumps past its target.
 */
export function endSwipe() {
  window.clearTimeout(settleTimer.id);
  document.documentElement.classList.remove("swiping", "settling");
  clear();
}

export default function SwipeNavigationWrapper({ children }: SwipeNavigationWrapperProps) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const currentIndex = ROUTES.indexOf(pathname);

  const touch = useRef({ mode: "idle" as Mode, x: 0, y: 0, time: 0 });

  const neighbour = (dx: number) => {
    const index = currentIndex + (dx < 0 ? 1 : -1);
    return currentIndex >= 0 && index >= 0 && index < ROUTES.length ? index : -1;
  };

  // Not far enough: page and pill glide back.
  const settle = () => {
    const root = document.documentElement;
    root.classList.remove("swiping");
    root.classList.add("settling");
    clear();
    window.clearTimeout(settleTimer.id);
    settleTimer.id = window.setTimeout(() => root.classList.remove("settling"), 400);
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    const startX = e.touches[0].clientX;
    // One finger only, and never inside something that scrolls sideways
    // itself. Not when the visitor has zoomed in, because then a sideways
    // drag is how they read. Not from the screen edge, which is the
    // browser's own back gesture.
    if (
      e.touches.length !== 1 ||
      (window.visualViewport?.scale ?? 1) > 1.01 ||
      startX < 20 ||
      startX > window.innerWidth - 20 ||
      target?.closest("[data-swipe-ignore], [data-carousel], .overflow-x-auto, pre, code")
    ) {
      if (touch.current.mode === "horizontal") settle();
      touch.current.mode = "ignored";
      return;
    }
    const { clientX, clientY } = e.touches[0];
    touch.current = { mode: "pending", x: clientX, y: clientY, time: Date.now() };
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    const state = touch.current;
    if (state.mode === "idle" || state.mode === "ignored") return;

    const dx = e.touches[0].clientX - state.x;
    const dy = e.touches[0].clientY - state.y;

    if (state.mode === "pending") {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (Math.abs(dx) < Math.abs(dy) * 1.2) {
        state.mode = "ignored";
        return;
      }
      state.mode = "horizontal";
      window.clearTimeout(settleTimer.id);
      document.documentElement.classList.remove("settling");
      document.documentElement.classList.add("swiping");
    }

    if (neighbour(dx) < 0) {
      show(dx * RESIST, 0);
      return;
    }
    const progress = Math.max(-1, Math.min(1, -dx / (window.innerWidth * 0.6)));
    show(dx * FOLLOW, progress);
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const state = touch.current;
    const wasHorizontal = state.mode === "horizontal";
    state.mode = "idle";
    if (!wasHorizontal) return;

    const dx = e.changedTouches[0].clientX - state.x;
    const target = neighbour(dx);
    const far = Math.abs(dx) > window.innerWidth * 0.2;
    const flick = Math.abs(dx) > 40 && Date.now() - state.time < 300;

    if (target >= 0 && (far || flick)) {
      navigate(ROUTES[target]);
    } else {
      settle();
    }
  };

  const handleTouchCancel = () => {
    if (touch.current.mode === "horizontal") settle();
    touch.current.mode = "idle";
  };

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchCancel}
      className="w-full"
    >
      {children}
    </div>
  );
}
