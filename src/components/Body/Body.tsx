import { useEffect, useLayoutEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Intro from "../Intro/Intro";
import Education from "../Education/Education";
import WorkExperience from "../WorkExperience/WorkExperience";
import Cv from "../Cv/Cv";
import NotFound from "../NotFound/NotFound";
import Blog from "../Blog/Blog";
import BlogPost from "../Blog/BlogPost";
import { BLOG_PATH, postPath } from "../../blog/meta";
import { postAt } from "../../blog/posts";
import { useLanguage } from "../../context/LanguageContext";
import { setHead } from "../common/head";
import { SITE_URL } from "../common/links";
import { ROUTES, reset, routeIndex, setNavigate, sync } from "../common/pager";

// In navigation order, like ROUTES.
const PAGES: Record<string, JSX.Element> = {
  "/": <Intro />,
  "/work-experience": <WorkExperience />,
  "/education": <Education />,
  "/cv": <Cv />,
  [BLOG_PATH]: <Blog />,
};

// A row of pages, like the tabs of an app. React only puts the pages in the
// document. Which one is in the flow, which ones are parked beside it and how
// the row moves is up to pager.ts, which works on the elements directly so a
// move can be caught and turned around at any moment.
export default function Body() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const index = routeIndex(pathname);
  // A blog post lives outside the row of pages, like a path that leads nowhere.
  const post = index < 0 ? postAt(pathname) : undefined;
  const { t, language } = useLanguage();

  // Every page has its own title and address, in the language of the page.
  useEffect(() => {
    const titles: Record<string, string> = {
      "/": t.meta.home,
      "/work-experience": t.meta.work,
      "/education": t.meta.education,
      "/cv": t.meta.cv,
      [BLOG_PATH]: t.meta.blog,
    };
    if (post) {
      setHead({
        title: post[language].title,
        description: post[language].summary,
        url: `${SITE_URL}${postPath(post.slug)}`,
      });
      return;
    }
    setHead({
      title: index < 0 ? t.meta.notFoundTitle : titles[ROUTES[index]],
      description: t.meta.description,
      url: index < 0 ? null : `${SITE_URL}${ROUTES[index]}`,
    });
  }, [index, post, language, t]);

  // The other pages join the document at the visitor's first sign of life,
  // well before a tap or swipe can land, or as soon as the path changes. A
  // crawler gives neither, so every URL keeps serving its own page only.
  const [first] = useState(index);
  const [awake, setAwake] = useState(false);
  const all = awake || index !== first;

  useEffect(() => {
    const events = ["pointermove", "pointerdown", "touchstart", "keydown"] as const;
    const wake = () => setAwake(true);
    events.forEach((event) => window.addEventListener(event, wake, { once: true, passive: true }));
    // The row decides where every page is scrolled to.
    window.history.scrollRestoration = "manual";
    return () => events.forEach((event) => window.removeEventListener(event, wake));
  }, []);

  useEffect(() => {
    setNavigate(navigate);
  }, [navigate]);

  // Before paint: a new path starts the row moving in the same frame the
  // navigation shows it, and pages that just mounted get their place.
  useLayoutEffect(() => {
    sync(index);
  }, [index, all]);

  useLayoutEffect(() => reset, []);

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="pager relative min-h-[100dvh] print:min-h-0 pb-8 md:pb-10 -mx-4 px-4 sm:-mx-8 sm:px-8 lg:-mx-12 lg:px-12 focus:outline-none"
    >
      {post && <BlogPost post={post} />}
      {index < 0 && !post && <NotFound />}
      <div data-pager-track className="relative">
        {ROUTES.map((route, at) =>
          all || at === index ? (
            // pager.ts adds the slot, aria-hidden and inert, before first paint.
            <div key={route} data-page={route}>
              {PAGES[route]}
            </div>
          ) : null
        )}
      </div>
    </main>
  );
}
