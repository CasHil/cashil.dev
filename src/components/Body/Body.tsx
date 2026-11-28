import { CSSProperties, useEffect, useLayoutEffect, useState } from "react";
import { Route, Routes, useLocation } from "react-router-dom";
import Intro from "../Intro/Intro";
import Education from "../Education/Education";
import WorkExperience from "../WorkExperience/WorkExperience";
import Cv from "../Cv/Cv";
import { ROUTES, endSwipe } from "../common/SwipeNavigationWrapper";

interface Leaving {
  pathname: string;
  /** Where the page was scrolled to, so it does not jump while it leaves. */
  scrollY: number;
  /** Where a swipe had already dragged it to. */
  x: string;
  opacity: string;
}

interface Shown {
  pathname: string;
  /** 1 towards the right in the navigation, -1 towards the left, null on first load. */
  step: number | null;
  leaving: Leaving | null;
}

function Page({ pathname }: { pathname: string }) {
  return (
    <Routes location={pathname}>
      <Route path="/" element={<Intro />} />
      <Route path="/cv" element={<Cv />} />
      <Route path="/work-experience" element={<WorkExperience />} />
      <Route path="/education" element={<Education />} />
    </Routes>
  );
}

// The pages lie side by side in navigation order. Going to a page on the right
// moves the current page out to the left while the new one comes in from the
// right, on the same curve as the navigation pill. Nothing animates on load.
export default function Body() {
  const { pathname } = useLocation();
  const [shown, setShown] = useState<Shown>({ pathname, step: null, leaving: null });

  if (shown.pathname !== pathname) {
    const to = ROUTES.indexOf(pathname);
    const before = ROUTES.indexOf(shown.pathname);
    const drag = document.documentElement.style;
    setShown({
      pathname,
      // A path outside the navigation has no side to come from: it only fades.
      step: to < 0 || before < 0 ? 0 : Math.sign(to - before),
      leaving: {
        pathname: shown.pathname,
        scrollY: window.scrollY,
        x: drag.getPropertyValue("--drag-x") || "0px",
        opacity: drag.getPropertyValue("--drag-fade") || "1",
      },
    });
  }

  // Before paint, so the new page is never shown at the old scroll position.
  useLayoutEffect(() => {
    endSwipe();
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, [pathname]);

  const { step, leaving } = shown;
  const leavingPath = leaving?.pathname;

  // The leaving page normally removes itself when its animation ends. This
  // covers the cases where that event never comes, such as a background tab.
  useEffect(() => {
    if (!leavingPath) return;
    const timer = window.setTimeout(
      () =>
        setShown((current) =>
          current.leaving?.pathname === leavingPath ? { ...current, leaving: null } : current
        ),
      1000
    );
    return () => window.clearTimeout(timer);
  }, [leavingPath]);

  const direction = { "--page-step": step ?? 0 } as CSSProperties;

  return (
    <main id="main-content" className="relative w-full pb-8 md:pb-10 overflow-y-clip">
      {/* The leaving page keeps its key, so it is the same element moving out
          and not a copy that has to load its images again. */}
      {leaving && (
        <div
          key={leaving.pathname}
          aria-hidden="true"
          // Keeps the keyboard out of a page that is on its way out.
          {...{ inert: "" }}
          className="page-out pointer-events-none absolute inset-x-0"
          style={
            {
              ...direction,
              top: -leaving.scrollY,
              "--out-x": leaving.x,
              "--out-opacity": leaving.opacity,
            } as CSSProperties
          }
          onAnimationEnd={(event) => {
            if (event.target !== event.currentTarget) return;
            setShown((current) => ({ ...current, leaving: null }));
          }}
        >
          <Page pathname={leaving.pathname} />
        </div>
      )}
      <div key={shown.pathname} className={step === null ? "page" : "page page-in"} style={direction}>
        <Page pathname={shown.pathname} />
      </div>
    </main>
  );
}
