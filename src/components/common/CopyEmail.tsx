import { useEffect, useRef, useState } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { EMAIL } from "./links";

/**
 * The email address at the end of every page, in display type. A click copies it; the hint above it
 * says so on hover and focus, and reads "Copied" for a moment after. Without a
 * clipboard (an old browser, an insecure page) the click opens the mail app.
 */
export default function CopyEmail() {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(EMAIL);
    } catch {
      window.location.href = `mailto:${EMAIL}`;
      return;
    }
    setCopied(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 1800);
  }

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={`${EMAIL}, ${t.contact.copyHint}`}
      className="group relative font-display text-3xl sm:text-5xl font-extrabold text-text-primary text-left rounded-sm underline decoration-[3px] underline-offset-[6px] decoration-accent hover:decoration-text-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
    >
      {EMAIL}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute left-0 bottom-full mb-2 font-sans whitespace-nowrap rounded-full bg-accent px-3 py-1 text-sm font-semibold text-ink-fixed transition-[opacity,transform] duration-150 ${
          copied
            ? "opacity-100 translate-y-0"
            : "opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 group-focus-visible:opacity-100 group-focus-visible:translate-y-0"
        }`}
      >
        {copied ? t.contact.copied : t.contact.copyHint}
      </span>
      <span role="status" className="sr-only">
        {copied ? t.contact.copied : ""}
      </span>
    </button>
  );
}
