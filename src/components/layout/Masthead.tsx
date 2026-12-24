import { useRef, useState } from "react";
import type { FocusEvent, ReactNode } from "react";
import { Link, NavLink, useLocation } from "../../platform/router";
import { useEscapeKey } from "../../platform/useEscapeKey";
import { useLanguage } from "../../context/LanguageContext";
import { useTheme } from "../../context/ThemeContext";
import { ROUTES, routeIndex } from "../common/pager";
import { BLOG_URL } from "../common/links";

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

function sunPath() {
  return "M12 3v1.5m0 15V21m9-9h-1.5M4.5 12H3m15.364-6.364l-1.06 1.06M6.697 17.303l-1.06 1.06m12.727 0l-1.06-1.06M6.697 6.697l-1.06-1.06M16 12a4 4 0 11-8 0 4 4 0 018 0z";
}

function moonPath() {
  return "M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z";
}

function globePath() {
  return "M12 21a9 9 0 100-18 9 9 0 000 18zm0 0c2.2-2.4 3.3-5.4 3.3-9S14.2 5.4 12 3m0 18c-2.2-2.4-3.3-5.4-3.3-9S9.8 5.4 12 3M3.5 9h17M3.5 15h17";
}

function contrastPath() {
  return "M12 21a9 9 0 100-18 9 9 0 000 18zm0-18v18";
}

function Icon({ d, className = "h-5 w-5" }: { d: string; className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d={d} />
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

type Option = { name: string; mark: ReactNode; code?: string; lang?: string; on: boolean; pick: () => void };

function Choice({ label, icon, options }: { label: string; icon: string; options: [Option, Option] }) {
  const second = options[1].on;
  return (
    <fieldset aria-label={label} className="m-0 min-w-0 border-0 p-0 flex items-center justify-between gap-4">
      <span aria-hidden="true" className="flex items-center gap-3 text-lg font-semibold text-text-secondary">
        <Icon d={icon} />
        {label}
      </span>
      <div className="relative shrink-0 grid grid-cols-2 p-1 rounded-full bg-track">
        <span
          aria-hidden="true"
          data-thumb
          className={`absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-full bg-text-primary transition-transform duration-300 ease-out motion-reduce:transition-none ${second ? "translate-x-full" : "translate-x-0"}`}
        />
        {options.map((o) => (
          <button
            key={o.name}
            type="button"
            lang={o.lang}
            aria-label={o.code ? `${o.code}, ${o.name}` : o.name}
            aria-pressed={o.on}
            onClick={o.pick}
            className={`relative flex items-center justify-center gap-2 min-h-[48px] w-[5.25rem] rounded-full text-lg font-semibold transition-colors duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand touch-manipulation ${o.on ? "text-canvas" : "text-text-secondary"}`}
          >
            {o.mark}
            {o.code}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function flagShapes(code: "en" | "nl") {
  return code === "en" ? (
    <>
      <rect width="28" height="20" fill="#012169" />
      <path d="M0 0L28 20M28 0L0 20" stroke="#fff" strokeWidth="4" />
      <path d="M0 0L28 20M28 0L0 20" stroke="#C8102E" strokeWidth="1.5" />
      <path d="M14 0V20M0 10H28" stroke="#fff" strokeWidth="7" />
      <path d="M14 0V20M0 10H28" stroke="#C8102E" strokeWidth="4" />
    </>
  ) : (
    <>
      <rect width="28" height="20" fill="#AE1C28" />
      <rect y="6.67" width="28" height="6.67" fill="#fff" />
      <rect y="13.33" width="28" height="6.67" fill="#21468B" />
    </>
  );
}

function Flag({ code, on }: { code: "en" | "nl"; on: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 28 20"
      data-flag={code}
      className={`h-[15px] w-[21px] rounded-[3px] transition-opacity duration-300 ${on ? "opacity-100" : "opacity-60"}`}
    >
      {flagShapes(code)}
    </svg>
  );
}

function PhoneSettings() {
  const { t, language, setLanguage } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  const toTheme = (want: "light" | "dark") => () => {
    if (theme !== want) toggleTheme();
  };
  return (
    <div data-phone-settings className="menu-settings md:hidden grid gap-3 border-t border-border-subtle pt-5">
      <Choice
        label={t.nav.language}
        icon={globePath()}
        options={[
          { name: "English", code: "EN", mark: <Flag code="en" on={language === "en"} />, lang: "en", on: language === "en", pick: () => setLanguage("en") },
          { name: "Nederlands", code: "NL", mark: <Flag code="nl" on={language === "nl"} />, lang: "nl", on: language === "nl", pick: () => setLanguage("nl") },
        ]}
      />
      <Choice
        label={t.nav.theme}
        icon={contrastPath()}
        options={[
          { name: t.nav.lightShort, mark: <span className={theme === "light" ? "text-accent" : ""}><Icon d={sunPath()} /></span>, on: theme === "light", pick: toTheme("light") },
          { name: t.nav.darkShort, mark: <Icon d={moonPath()} />, on: theme === "dark", pick: toTheme("dark") },
        ]}
      />
    </div>
  );
}

function Settings() {
  const setting = `inline-flex items-center gap-2 min-h-[44px] px-2 md:px-3 text-[15px] ${quiet}`;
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
      <PhoneSettings />
      <div className="max-md:hidden md:contents">
        <button type="button" lang={other.code} onClick={() => setLanguage(other.code)} className={setting}>
          <span aria-hidden="true" className="lg:hidden">{other.code.toUpperCase()}</span>
          <span className="max-lg:sr-only">{other.label}</span>
        </button>
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={isDark ? t.nav.toLight : t.nav.toDark}
          className={`${setting} md:justify-center md:h-11 md:w-11 md:px-0`}
        >
          <ThemeIcon isDark={isDark} />
          <span className="sr-only">{isDark ? t.nav.light : t.nav.dark}</span>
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
            className="nav-pill max-md:hidden pointer-events-none absolute inset-y-0 left-0 w-[calc(100%/var(--count))] overflow-hidden isolate rounded-b-[20px] bg-accent text-ink-fixed"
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
    <header data-followed={followed} onBlur={closeWhenFocusLeaves} className="sticky top-0 w-full bg-canvas print:hidden z-40 border-b border-border-subtle">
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
          className="max-md:basis-full max-md:bg-canvas md:contents"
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
