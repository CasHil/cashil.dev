import type { Language } from "../../i18n/types";

export const EMAIL = "hello@cashil.dev";
export const LINKEDIN_URL = "https://www.linkedin.com/in/casper-hildebrand/";
export const GITHUB_URL = "https://github.com/CasHil";
export const SITE_URL = "https://cashil.dev";
export const BLOG_URL = "https://blog.cashil.dev";
export const LESSONS_URL = "https://informatica.cashil.dev";
export const DOUBLETAKE_URL = "https://github.com/CasHil/doubletake";
export const OLAF_URL = "https://olaf.cashil.dev";

export function cvPdf(language: Language) {
  const fileName =
    language === "nl" ? "Casper_Hildebrand_CV_NL.pdf" : "Casper_Hildebrand_CV.pdf";
  return { fileName, url: `/cv/${fileName}` };
}


export const pageWidth = "max-w-2xl sm:max-w-3xl lg:max-w-5xl xl:max-w-6xl mx-auto px-4 sm:px-8 lg:px-12";

export const pageEnd = "dark page-end bg-canvas text-text-primary";

const top = "bg-canvas text-text-primary band -mt-6 sm:-mt-8 pt-8 sm:pt-14 pb-10 sm:pb-12 print:py-0";

export const pageTop = `page-top ${top}`;

export const homeTop = `dark page-end home-top ${top}`;

export const whiteBand = "on-white band py-10 lg:py-16 print:py-0";

export const pageStack = "space-y-10 sm:space-y-12";

export const pageTitle =
  "font-display font-extrabold text-4xl sm:text-6xl leading-[1.04] text-text-primary";

export const sheet = "rounded-3xl p-6 sm:p-10 bg-surface shadow-lift print:p-0 print:shadow-none";

export const sheetRows = "divide-y divide-border-subtle -my-7";

export const sectionTitle = "font-display text-3xl sm:text-4xl font-extrabold text-text-primary";

export const pageLead = "text-lg sm:text-xl leading-snug text-text-secondary";

export const actionRow = "flex flex-wrap items-center gap-2 sm:gap-3 print:hidden";

const button =
  "inline-flex items-center justify-center px-[22px] sm:px-7 min-h-[58px] rounded-full font-bold text-lg leading-none whitespace-nowrap transition-[transform,background-color] duration-200 active:scale-95 active:duration-75 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-brand focus-visible:ring-offset-canvas";

export const primaryButton = `${button} bg-accent text-on-accent hover:bg-accent/90 active:bg-accent/80`;

export const secondaryButton = `${button} bg-quiet text-text-primary hover:bg-quiet/80 active:bg-quiet/60`;

export const textLink =
  "font-semibold whitespace-nowrap underline underline-offset-4 decoration-2 decoration-text-primary/30 dark:decoration-accent transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 text-text-primary hover:decoration-text-primary focus-visible:ring-brand";
