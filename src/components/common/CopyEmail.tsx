import { useRef, useState } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { EMAIL } from "./links";

const copyIcon = "M9 9h10v10H9zM5 15V5h10";
const checkIcon = "M5 12.5l4.5 4.5L19 7.5";
const COPIED_FOR_MS = 2000;

function Icon({ path, strokeWidth, className }: { path: string; strokeWidth: string; className: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`copy-icon absolute inset-0 h-5 w-5 ${className}`}
    >
      <path d={path} />
    </svg>
  );
}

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
    timer.current = window.setTimeout(() => setCopied(false), COPIED_FOR_MS);
  }

  return (
    <button
      type="button"
      onClick={copy}
      data-copied={copied}
      className="group inline-flex items-center gap-3 min-h-[44px] text-left rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
    >
      <span className="text-lg sm:text-xl font-semibold text-text-primary underline decoration-2 underline-offset-4 decoration-text-primary/30 dark:decoration-accent-text group-hover:decoration-text-primary transition-colors">
        {EMAIL}
      </span>
      {" "}
      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-text-muted group-hover:text-text-primary transition-colors">
        <span aria-hidden="true" className="relative h-5 w-5">
          <Icon path={copyIcon} strokeWidth="2" className="copy-icon-copy" />
          <Icon path={checkIcon} strokeWidth="2.5" className="copy-icon-check text-text-primary" />
        </span>
        <span className="inline-block min-w-[10ch]">
          <span key={String(copied)} className={`label-in ${copied ? "text-text-primary" : ""}`}>
            {copied ? t.contact.copied : t.contact.copyHint}
          </span>
        </span>
      </span>
      <output className="sr-only">
        {copied ? t.contact.copied : ""}
      </output>
    </button>
  );
}
