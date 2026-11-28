import { CSSProperties, useLayoutEffect, useRef } from "react";
import { Route, Routes, useLocation } from "react-router-dom";
import Intro from "../Intro/Intro";
import Education from "../Education/Education";
import WorkExperience from "../WorkExperience/WorkExperience";
import Cv from "../Cv/Cv";
import { ROUTES } from "../common/SwipeNavigationWrapper";

// The new page arrives from the side the navigation pill is travelling to,
// with the same timing, so the two read as one movement. The old page does not
// fade out first: waiting for it is what made switching feel slow.
export default function Body() {
  const location = useLocation();
  const { pathname } = location;

  // null on the first page: nothing animates on load.
  const arrival = useRef<{ pathname: string; from: string | null }>({ pathname, from: null });
  if (arrival.current.pathname !== pathname) {
    const to = ROUTES.indexOf(pathname);
    const before = ROUTES.indexOf(arrival.current.pathname);
    // A path outside the navigation has no side to come from: it only fades.
    const step = to < 0 || before < 0 ? 0 : to - before;
    arrival.current = {
      pathname,
      from: step > 0 ? "0.75rem" : step < 0 ? "-0.75rem" : "0",
    };
  }
  const { from } = arrival.current;

  // Before paint, so the new page is never shown at the old scroll position.
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, [pathname]);

  return (
    <main id="main-content" className="w-full pb-8 md:pb-10">
      <div
        key={pathname}
        className={from === null ? undefined : "page-in"}
        style={from === null ? undefined : ({ "--page-from": from } as CSSProperties)}
      >
        <Routes location={location}>
          <Route path="/" element={<Intro />} />
          <Route path="/cv" element={<Cv />} />
          <Route path="/work-experience" element={<WorkExperience />} />
          <Route path="/education" element={<Education />} />
        </Routes>
      </div>
    </main>
  );
}
