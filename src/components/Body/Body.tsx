import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import Intro from "../Intro/Intro";
import Education from "../Education/Education";
import WorkExperience from "../WorkExperience/WorkExperience";
import Cv from "../Cv/Cv";
import { MOVE_CURVE, MOVE_MS, ROUTES, levelPages, releasePill, routeIndex } from "../common/pager";

// In navigation order, like ROUTES.
const PAGES = [<Intro />, <WorkExperience />, <Education />, <Cv />];

interface View {
  /** Index of the page that is in the document flow and sets the height. -1 for an unknown path. */
  active: number;
  /** Index of the page that is sliding in, while one is. */
  target: number | null;
}

// A row of pages, like the tabs of an app. The current one is in the flow, its
// neighbours are parked one page width to the left and right, out of sight.
// Going to another page slides the whole row, on the compositor, and only then
// makes the new page the current one. A swipe drags the same row (see
// SwipeNavigationWrapper), so the next page is under the finger from the
// first pixel.
export default function Body() {
  const { pathname } = useLocation();
  const index = routeIndex(pathname);
  const [view, setView] = useState<View>({ active: index, target: null });
  const mainRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const settled = useRef(index);

  // The other pages join the document at the visitor's first sign of life,
  // well before a tap or swipe can land. A crawler never gives one, so every
  // URL keeps serving its own page and nothing else.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const events = ["pointermove", "pointerdown", "touchstart", "keydown"] as const;
    const wake = () => setReady(true);
    events.forEach((event) => window.addEventListener(event, wake, { once: true, passive: true }));
    // The row puts every page at the top itself.
    window.history.scrollRestoration = "manual";
    return () => events.forEach((event) => window.removeEventListener(event, wake));
  }, []);

  const heading = view.target ?? view.active;
  if (heading !== index) {
    // A path outside the navigation has no place in the row: it just appears.
    const inRow = index >= 0 && heading >= 0;
    setView(inRow ? { active: heading, target: index } : { active: index, target: null });
  }

  useLayoutEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    // First, before anything below makes the browser compute styles: give the
    // pill back to its transition. Otherwise it is drawn for one frame at the
    // new item plus the old drag, and overshoots.
    let ms = MOVE_MS;
    if (view.target !== null) {
      // After a swipe the row is already part of the way. The rest takes less time.
      const done = parseFloat(track.dataset.done ?? "0") || 0;
      ms = Math.round(220 + (MOVE_MS - 220) * (1 - done));
      releasePill(ms);
    }
    delete track.dataset.done;

    // A new current page: the row snaps back to rest in the same frame, before
    // paint, so the page that slid in does not move when it takes its place.
    if (settled.current !== view.active) {
      settled.current = view.active;
      track.style.transition = "none";
      track.style.transform = "";
      window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
      levelPages(track);
      // A link inside the old page that brought the visitor here is now inert.
      if (!document.activeElement || document.activeElement === document.body) {
        mainRef.current?.focus({ preventScroll: true });
      }
    }

    if (view.target === null) {
      track.style.willChange = "";
      return;
    }

    const target = view.target;
    const side = Math.sign(target - view.active);
    levelPages(track);

    const finish = () =>
      setView((current) => (current.target === target ? { active: target, target: null } : current));
    const onEnd = (event: TransitionEvent) => {
      if (event.target === track && event.propertyName === "transform") finish();
    };
    track.addEventListener("transitionend", onEnd);
    // For when the transition never reports back, such as in a background tab.
    const timer = window.setTimeout(finish, ms + 250);

    track.style.willChange = "transform";
    track.style.transition = `transform ${ms}ms ${MOVE_CURVE}`;
    track.style.transform = `translate3d(calc(${-side} * (100% + var(--page-gap))), 0, 0)`;

    return () => {
      track.removeEventListener("transitionend", onEnd);
      window.clearTimeout(timer);
    };
  }, [view]);

  return (
    <main
      id="main-content"
      ref={mainRef}
      tabIndex={-1}
      className="pager relative min-h-[100dvh] print:min-h-0 pb-8 md:pb-10 -mx-4 px-4 sm:-mx-8 sm:px-8 lg:-mx-12 lg:px-12 focus:outline-none"
    >
      <div
        ref={trackRef}
        data-pager-track
        data-sliding={view.target === null ? undefined : ""}
        className="relative"
      >
        {PAGES.map((page, at) => {
          const isActive = at === view.active;
          const isTarget = at === view.target;
          if (!isActive && !isTarget && !ready) return null;
          // While a page slides in, it is the only one beside the current page.
          const beside = view.target === null ? Math.abs(at - view.active) === 1 : isTarget;
          return (
            <div
              key={ROUTES[at]}
              data-page={ROUTES[at]}
              data-slot={isActive ? "active" : at < view.active ? "left" : "right"}
              data-beside={beside ? "" : undefined}
              aria-hidden={isActive ? undefined : true}
              // Keeps the keyboard and find-in-page out of the pages off screen.
              {...(isActive ? {} : { inert: "" })}
            >
              {page}
            </div>
          );
        })}
      </div>
    </main>
  );
}
