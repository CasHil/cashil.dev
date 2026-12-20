export type FeaturedProjectId = "blog" | "lessons" | "fractals";

export type ProjectId =
  | FeaturedProjectId
  | "chords"
  | "olafRs"
  | "cashilDev"
  | "slidevBrand"
  | "paymentRequests"
  | "cvInAnHour"
  | "escapeRoom"
  | "target"
  | "floorPlans";

export interface ProjectLinks {
  id: ProjectId;
  site?: string;
  code?: string;
}

export const BLOG_URL = "https://blog.cashil.dev";
export const LESSONS_URL = "https://informatica.cashil.dev";
export const FRACTALS_URL = "https://fractals.cashil.dev";

const github = (repo: string) => `https://github.com/CasHil/${repo}`;

export const projects: ProjectLinks[] = [
  { id: "blog", site: BLOG_URL },
  { id: "lessons", site: LESSONS_URL },
  { id: "fractals", site: FRACTALS_URL },
  { id: "chords", site: "https://chords.cashil.dev" },
  { id: "olafRs", code: github("olaf-rs") },
  { id: "cashilDev", code: github("cashil.dev") },
  { id: "slidevBrand", code: github("slidev-brand") },
  { id: "paymentRequests", code: github("payment-request-application") },
  { id: "cvInAnHour", site: "https://cashil.github.io/harvest-ai-hackathon/", code: github("harvest-ai-hackathon") },
  { id: "escapeRoom", site: "https://cashil.github.io/digitale_escaperoom_binaire_getallen" },
  { id: "target", code: github("tARget") },
  { id: "floorPlans", code: github("FML-downloader-chrome-extension") },
];
