import { useRef, useState } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { EMAIL } from "./links";

const copyIcon = "M9 9h10v10H9zM5 15V5h10";
const checkIcon = "M5 12.5l4.5 4.5L19 7.5";

export default function CopyEmail() {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  async function copy() {
    try {
      await navigator.clipboard.writeText(EMAIL);
    } catch {
      window.location.href = `mailto:${EMAIL}`;
      return;
    }
    window.clearTimeout(timer.current);
    setCopied(true);
  }

  function leave() {
    if (!copied) return;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 600);
  }

  return (
    <button
      type="button"
      onClick={copy}
      onPointerLeave={leave}
      onBlur={leave}
      aria-label={`${EMAIL}, ${t.contact.copyHint}`}
      className="group inline-flex items-center gap-3 min-h-[44px] text-left rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
    >
      <span className="text-lg sm:text-xl font-semibold text-text-primary underline decoration-2 underline-offset-4 decoration-text-primary/30 dark:decoration-accent group-hover:decoration-text-primary transition-colors">
        {EMAIL}
      </span>
      <span aria-hidden="true" className="inline-flex items-center gap-1.5 text-sm font-semibold text-text-muted group-hover:text-text-primary transition-colors">
        <span className="relative h-5 w-5">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={`absolute inset-0 h-5 w-5 transition-opacity duration-100 ${copied ? "opacity-0" : "opacity-100"}`}
          >
            <path d={copyIcon} />
          </svg>
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={`absolute inset-0 h-5 w-5 text-text-primary transition-opacity duration-100 ${copied ? "opacity-100" : "opacity-0"}`}
          >
            <path d={checkIcon} />
          </svg>
        </span>
        <span className="relative">
          <span className={`transition-opacity duration-100 ${copied ? "opacity-0" : "opacity-100"}`}>
            {t.contact.copyHint}
          </span>
          <span
            className={`absolute left-0 top-0 whitespace-nowrap text-text-primary transition-opacity duration-100 ${copied ? "opacity-100" : "opacity-0"}`}
          >
            {t.contact.copied}
          </span>
        </span>
      </span>
      <output className="sr-only">
        {copied ? t.contact.copied : ""}
      </output>
    </button>
  );
}
