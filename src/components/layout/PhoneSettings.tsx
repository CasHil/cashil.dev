import type { ReactNode } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { useTheme } from "../../context/ThemeContext";
import { contrastPath, globePath, Icon, moonPath, sunPath } from "./Icon";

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

export default function PhoneSettings() {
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
