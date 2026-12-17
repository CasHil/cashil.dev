import { CSSProperties } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useLanguage } from "../../context/LanguageContext";
import { useTheme } from "../../context/ThemeContext";
import { ROUTES, routeIndex } from "../common/pager";
import { BLOG_URL } from "../common/links";

const quiet =
  "font-semibold text-text-secondary hover:text-text-primary transition-colors rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand touch-manipulation";

const navLabel =
  "flex items-center justify-center min-h-[44px] md:min-h-[40px] px-1 lg:px-3 text-[15px] font-semibold";

const navItemClass = `${navLabel} rounded-full text-on-ink md:text-text-secondary md:hover:text-text-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-on-ink md:focus-visible:ring-brand touch-manipulation`;

// One navigation, always within reach. On a phone it is a bar at the bottom of
// the screen, where the thumb is. From 768px it sits in the header, which
// sticks. At both sizes the items are equally wide, so the sunflower pill
// can slide to the page you pick.
export default function Masthead() {
  const { t, language, setLanguage } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";
  const { pathname } = useLocation();

  const other =
    language === "en"
      ? ({ code: "nl", label: "Nederlands" } as const)
      : ({ code: "en", label: "English" } as const);

  const labels: Record<string, string> = {
    "/": t.nav.overview,
    "/work-experience": t.nav.work,
    "/education": t.nav.education,
    "/cv": t.nav.cv,
  };
  // The bar holds only the pages of this site. The blog is a site of its own,
  // so it sits with the utility links on the right and carries an arrow that
  // says it leaves this site (NN/g on utility navigation, USWDS external link
  // indicator).
  const navItems = ROUTES.map((to) => ({ to, label: labels[to] }));
  const count = navItems.length;
  const activeIndex = routeIndex(pathname);

  return (
    <header className="w-full bg-canvas print:hidden md:sticky md:top-0 z-40 md:border-b md:border-border-subtle">
      <div className="max-w-2xl sm:max-w-3xl lg:max-w-5xl xl:max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 py-2 md:py-3 flex items-center justify-between gap-x-2 md:gap-x-6">
        <Link
          to="/"
          className="inline-flex items-center min-h-[44px] whitespace-nowrap font-display text-lg min-[400px]:text-xl font-extrabold text-text-primary rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          {t.sidebar.name}
        </Link>

        <nav
          aria-label={t.nav.main}
          className="fixed inset-x-0 bottom-0 z-40 px-3 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-canvas md:static md:inset-auto md:ml-auto md:p-0 md:bg-transparent"
        >
          <div
            className="relative p-1.5 rounded-full bg-ink md:p-1 md:bg-track md:w-[27rem]"
            style={{ "--count": count } as CSSProperties}
          >
            <ul role="list" className="grid grid-cols-[repeat(var(--count),minmax(0,1fr))]">
              {navItems.map((item) => (
                <li key={item.to}>
                  <NavLink to={item.to} end={item.to === "/"} className={navItemClass}>
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>

            {/* The pill is a window one item wide onto a sunflower copy of the
                bar. The window slides one way and the copy inside it the other,
                by the same amount, so the labels stand still and each letter
                turns indigo exactly where the pill covers it. Both are
                transforms, so the pill never repaints while it moves. */}
            {activeIndex >= 0 && (
              <div
                aria-hidden="true"
                data-nav-pill
                className="nav-pill pointer-events-none absolute inset-y-1.5 left-1.5 w-[calc((100%-0.75rem)/var(--count))] md:inset-y-1 md:left-1 md:w-[calc((100%-0.5rem)/var(--count))] overflow-hidden isolate rounded-full bg-accent text-ink-fixed"
                style={{ "--at": activeIndex } as CSSProperties}
              >
                <div
                  className="nav-pill-labels grid grid-cols-[repeat(var(--count),minmax(0,1fr))]"
                  style={{ width: `${count * 100}%` }}
                >
                  {navItems.map((item) => (
                    <span key={item.to} className={navLabel}>
                      {item.label}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </nav>

        <div className="flex items-center -mr-3">
          <a
            href={BLOG_URL}
            data-external-link
            aria-label={`${t.nav.blog} ${t.nav.otherSite}`}
            className={`inline-flex items-center gap-1 min-h-[44px] px-2 md:px-3 text-[15px] ${quiet}`}
          >
            {t.nav.blog}
            <svg
              className="h-3.5 w-3.5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2.5}
              aria-hidden="true"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M7 17L17 7M8 7h9v9" />
            </svg>
          </a>
          <button
            type="button"
            lang={other.code}
            onClick={() => setLanguage(other.code)}
            className={`inline-flex items-center min-h-[44px] px-2 md:px-3 text-[15px] ${quiet}`}
          >
            {/* Below 400px the header also holds the blog link, so the
                language shows as its code there; the full name stays the
                accessible name. */}
            <span aria-hidden="true" className="min-[400px]:hidden">
              {other.code.toUpperCase()}
            </span>
            <span className="sr-only min-[400px]:not-sr-only">{other.label}</span>
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? t.nav.toLight : t.nav.toDark}
            className={`inline-flex items-center justify-center h-11 w-11 ${quiet}`}
          >
            <svg
              className="h-5 w-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
              aria-hidden="true"
            >
              {isDark ? (
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 3v1.5m0 15V21m9-9h-1.5M4.5 12H3m15.364-6.364l-1.06 1.06M6.697 17.303l-1.06 1.06m12.727 0l-1.06-1.06M6.697 6.697l-1.06-1.06M16 12a4 4 0 11-8 0 4 4 0 018 0z"
                />
              ) : (
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"
                />
              )}
            </svg>
          </button>
        </div>
      </div>
    </header>
  );
}
