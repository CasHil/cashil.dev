import { Language } from "../../i18n/types";

export const EMAIL = "hello@cashil.dev";
export const LINKEDIN_URL = "https://www.linkedin.com/in/casper-hildebrand/";
export const GITHUB_URL = "https://github.com/CasHil";
export const SITE_URL = "https://cashil.dev";
/** The blog is its own site, built in Casper's home repo (tooling/projects/blog). */
export const BLOG_URL = "https://blog.cashil.dev";

export function cvPdf(language: Language) {
  const fileName =
    language === "nl" ? "Casper_Hildebrand_CV_NL.pdf" : "Casper_Hildebrand_CV.pdf";
  return { fileName, url: `/cv/${fileName}` };
}

// The shapes every page shares. They live here so no page can drift from the others.

/** The gap between the sections of a page. */
export const pageStack = "space-y-10 sm:space-y-12";

/** The indigo panel: the opening of every page and the contact block. */
export const panel = "bg-ink rounded-[2rem] sm:rounded-[2.5rem] px-6 py-8 sm:p-10 lg:p-12";

/** The title of a page, on a panel. */
export const pageTitle =
  "font-display font-extrabold text-4xl sm:text-6xl leading-[1.04] text-on-ink";

/** The title of a page that opens on plain type instead of a panel. */
export const plainTitle =
  "font-display font-extrabold text-4xl sm:text-6xl leading-[1.04] text-text-primary";

/** The line under a page title, on a panel. */
export const panelLead = "text-lg sm:text-xl leading-snug text-on-ink/80";

/** A row of buttons. */
export const actionRow = "flex flex-wrap items-center gap-2 sm:gap-3 print:hidden";

// Two buttons, the same on every page: one filled, one outlined.
const button =
  "inline-flex items-center justify-center px-4 sm:px-6 min-h-[48px] rounded-full font-semibold text-[15px] sm:text-base whitespace-nowrap border active:opacity-75 transition-[opacity,background-color] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-accent focus-visible:ring-offset-ink";

/** The filled button: sunflower. */
export const primaryButton = `${button} border-accent bg-accent text-ink-fixed hover:opacity-90`;

/** The outlined button. */
export const secondaryButton = `${button} border-on-ink/60 text-on-ink hover:bg-on-ink/10`;

/** A link in running text on the cream page. Not a call to action. */
export const textLink =
  "font-semibold whitespace-nowrap underline underline-offset-4 decoration-2 decoration-accent transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 text-text-primary hover:decoration-text-primary focus-visible:ring-brand";
