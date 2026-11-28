import { Language } from "../../i18n/types";

export const EMAIL = "casperhildebrand@gmail.com";
export const LINKEDIN_URL = "https://www.linkedin.com/in/casper-hildebrand/";
export const GITHUB_URL = "https://github.com/CasHil";

export function cvPdf(language: Language) {
  const fileName =
    language === "nl" ? "Casper_Hildebrand_CV_NL.pdf" : "Casper_Hildebrand_CV.pdf";
  return { fileName, url: `/cv/${fileName}` };
}

// Two buttons, the same on every page: one filled, one outlined.
const button =
  "inline-flex items-center justify-center px-4 sm:px-6 min-h-[48px] rounded-full font-semibold text-[15px] sm:text-base whitespace-nowrap border active:opacity-75 transition-[opacity,background-color] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2";

/** The filled button on an indigo panel: sunflower. */
export const primaryButton = `${button} border-accent bg-accent text-ink-fixed hover:opacity-90 focus-visible:ring-accent focus-visible:ring-offset-ink`;

/** The outlined button on an indigo panel. */
export const secondaryButton = `${button} border-on-ink/50 text-on-ink hover:bg-on-ink/10 focus-visible:ring-accent focus-visible:ring-offset-ink`;

/** The filled button on the cream page: indigo. */
export const primaryButtonOnPage = `${button} border-brand bg-brand text-canvas hover:opacity-90 focus-visible:ring-brand focus-visible:ring-offset-canvas`;

/** The outlined button on the cream page. */
export const secondaryButtonOnPage = `${button} border-text-primary/60 text-text-primary hover:bg-surface-subtle focus-visible:ring-brand focus-visible:ring-offset-canvas`;

/** A link in running text on the cream page. Not a call to action. */
export const textLink =
  "font-semibold whitespace-nowrap underline underline-offset-4 decoration-2 decoration-accent transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 text-text-primary hover:decoration-text-primary focus-visible:ring-brand";
