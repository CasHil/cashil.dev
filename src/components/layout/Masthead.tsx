import { useRef, useState } from "react";
import type { FocusEvent } from "react";
import { Link, NavLink, useLocation } from "../../platform/router";
import { useEscapeKey } from "../../platform/useEscapeKey";
import { useLanguage } from "../../context/LanguageContext";
import { useTheme } from "../../context/ThemeContext";
import { ROUTES, routeIndex } from "../common/pager";
import { BLOG_URL } from "../common/links";
import { Icon, moonPath, sunPath } from "./Icon";

const quiet =
  "font-semibold text-text-secondary hover:text-text-primary transition-colors rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand touch-manipulation";

const navLabel =
  "flex items-center justify-center min-h-[44px] md:min-h-[58px] md:pt-3.5 px-1 md:font-display md:text-[17px] lg:text-lg md:leading-none md:font-extrabold md:tracking-tight";

function MenuIcon() {
  return (
    <svg className="menu-icon h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.25} strokeLinecap="round" aria-hidden="true">
      <path d="M2 8h20" />
      <path d="M2 16h20" />
    </svg>
  );
}

function ThemeIcon({ isDark }: { isDark: boolean }) {
  return <Icon d={isDark ? sunPath() : moonPath()} />;
}

function groupClasses() {
  return {
    heading: "sr-only",
    group: "md:contents",
  };
}

function BlogLink() {
  const { t } = useLanguage();
  return (
    <a
      href={BLOG_URL}
      data-external-link
      aria-label={`${t.nav.blog} ${t.nav.otherSite}`}
      className={`nav-out max-lg:hidden inline-flex items-center gap-1 min-h-[44px] px-2 md:px-3 text-[15px] ${quiet}`}
    >
      {t.nav.blog}
      <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5} aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M7 17L17 7M8 7h9v9" />
      </svg>
    </a>
  );
}

function Settings() {
  const setting = `inline-flex items-center gap-2.5 md:gap-2 min-h-[48px] md:min-h-[44px] md:px-3 text-lg md:text-[15px] max-md:text-text-primary ${quiet}`;
  const { t, language, setLanguage } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";
  const { heading, group } = groupClasses();
  const other =
    language === "en"
      ? ({ code: "nl", label: "Nederlands" } as const)
      : ({ code: "en", label: "English" } as const);

  return (
    <section aria-labelledby="menu-settings" data-menu-group="settings" className={group}>
      <p id="menu-settings" className={heading}>
        {t.nav.settings}
      </p>
      <div
        data-phone-settings
        className="menu-settings md:contents max-md:flex max-md:items-center max-md:justify-between max-md:border-t max-md:border-border-subtle max-md:pt-4"
      >
        <button type="button" lang={other.code} onClick={() => setLanguage(other.code)} className={setting}>
          <span aria-hidden="true" className="max-md:hidden lg:hidden">{other.code.toUpperCase()}</span>
          <span className="md:max-lg:sr-only">{other.label}</span>
        </button>
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={isDark ? t.nav.toLight : t.nav.toDark}
          className={`${setting} md:justify-center md:h-11 md:w-11 md:px-0`}
        >
          <ThemeIcon isDark={isDark} />
          <span className="md:sr-only">{isDark ? t.nav.light : t.nav.dark}</span>
        </button>
      </div>
    </section>
  );
}

// Stryker disable next-line all: no page has sub-pages and no path starts with //, so end changes nothing
const matchesOnlyItself = (to: string) => to === "/";

function PageLinks({ onFollow }: { onFollow: () => void }) {
  const navItemClass = `${navLabel} max-md:justify-start max-md:min-h-[clamp(3.5rem,9dvh,4.75rem)] max-md:-mx-4 max-md:sm:-mx-8 max-md:px-4 max-md:sm:px-8 max-md:font-display max-md:text-[clamp(2rem,10.5vw,2.75rem)] max-md:leading-none max-md:font-extrabold max-md:tracking-tight text-text-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand touch-manipulation`;
  const { t } = useLanguage();
  const { pathname } = useLocation();
  const labels: Record<string, string> = {
    "/": t.nav.overview,
    "/work-experience": t.nav.work,
    "/education": t.nav.education,
    "/cv": t.nav.cv,
  };
  const navItems = ROUTES.map((to) => ({ to, label: labels[to] }));
  const count = navItems.length;
  const activeIndex = routeIndex(pathname);

  return (
    <nav aria-label={t.nav.main} data-page-links className="md:ml-auto md:self-start">
      <div className="relative md:w-[24rem] lg:w-[29rem]" style={{ "--count": count }}>
        {/* oxlint-disable-next-line jsx-a11y/no-redundant-roles -- Safari drops list semantics from a list without bullets: https://bugs.webkit.org/show_bug.cgi?id=170179 */}
        <ul role="list" className="md:grid md:grid-cols-[repeat(var(--count),minmax(0,1fr))]">
          {navItems.map((item) => (
            <li key={item.to} className="menu-row">
              <NavLink to={item.to} end={matchesOnlyItself(item.to)} onClick={onFollow} className={navItemClass}>
                <span className="menu-name">{item.label}</span>
              </NavLink>
            </li>
          ))}
        </ul>

        {activeIndex >= 0 && (
          <div
            aria-hidden="true"
            data-nav-pill
            className="nav-pill max-md:hidden pointer-events-none absolute inset-y-0 left-0 w-[calc(100%/var(--count))] overflow-hidden isolate rounded-b-xl bg-accent text-on-accent"
            style={{ "--at": activeIndex }}
          >
            <div className="nav-pill-labels grid grid-cols-[repeat(var(--count),minmax(0,1fr))]" style={{ width: `${count * 100}%` }}>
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
  );
}

function useMenu(pathname: string) {
  const [openAt, setOpenAt] = useState<string | null>(null);
  const [followed, setFollowed] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const open = openAt === pathname;
  useEscapeKey(open, () => {
    setOpenAt(null);
    // Stryker disable next-line all: the button is mounted whenever Escape can close the menu
    button.current?.focus();
  });
  const toggle = () => {
    setFollowed(false);
    setOpenAt(open ? null : pathname);
  };
  const follow = () => {
    setFollowed(true);
    setOpenAt(null);
  };
  const closeWhenFocusLeaves = (event: FocusEvent<HTMLElement>) => {
    const next = event.relatedTarget;
    if (next instanceof Node && !event.currentTarget.contains(next)) setOpenAt(null);
  };
  return { open, followed, button, toggle, follow, closeWhenFocusLeaves };
}

export default function Masthead() {
  const { t } = useLanguage();
  const { pathname } = useLocation();
  const { open, followed, button, toggle, follow, closeWhenFocusLeaves } = useMenu(pathname);

  return (
    <header data-followed={followed} onBlur={closeWhenFocusLeaves} className={`${pathname === "/" ? "dark home-header" : ""} sticky top-0 w-full bg-field print:hidden z-40`}>
      <div className="max-w-2xl sm:max-w-3xl lg:max-w-5xl xl:max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 max-md:py-2 md:min-h-[72px] flex flex-wrap md:flex-nowrap items-center justify-between gap-x-2 md:gap-x-4 lg:gap-x-6">
        <Link
          to="/"
          className="inline-flex items-center min-h-[44px] whitespace-nowrap font-display text-lg min-[400px]:text-xl font-extrabold text-text-primary rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          {t.sidebar.name}
        </Link>

        <button
          ref={button}
          type="button"
          data-menu-button
          aria-expanded={open}
          aria-controls="site-menu"
          onClick={toggle}
          className={`md:hidden inline-flex items-center gap-2 min-h-[48px] min-w-[48px] -mr-3 px-3 text-[17px] ${quiet} text-text-primary`}
        >
          <span key={String(open)} className="label-in">
            {open ? t.nav.close : t.nav.menu}
          </span>
          <MenuIcon />
        </button>

        <div
          id="site-menu"
          data-menu
          data-open={open}
          className="max-md:basis-full max-md:bg-field md:contents"
        >
          <div className="menu-sheet md:contents">
            <PageLinks onFollow={follow} />
            <div className="nav-side md:flex md:items-center md:-mr-3 md:pl-1">
              <BlogLink />
              <Settings />
            </div>
          </div>
        </div>
      </div>
      <div aria-hidden="true" data-menu-edge={open} className="md:hidden border-b border-border-subtle pointer-events-none" />
    </header>
  );
}
