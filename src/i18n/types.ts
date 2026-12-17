import type { Entry } from "./career";

export type Language = "en" | "nl";

export interface NavTranslations {
  overview: string;
  work: string;
  education: string;
  cv: string;
  blog: string;
  /** Screen-reader note that a link leaves cashil.dev. */
  otherSite: string;
  toDark: string;
  toLight: string;
  skip: string;
  main: string;
}

export interface SidebarTranslations {
  name: string;
  role: string;
  location: string;
  year: string;
}

export interface CvTranslations {
  title: string;
  headline: string;
  downloadPdf: string;
  otherLanguagePdf: string;
  profileHeading: string;
  profile: string;
  experienceHeading: string;
  educationHeading: string;
  skillsHeading: string;
  skills: SkillGroup[];
}

export interface SkillGroup {
  category: string;
  items: string;
}

export interface TimelineRow {
  period: string;
  what: string;
}

/** One of his other sites, shown on the home page. */
export interface Highlight {
  title: string;
  text: string;
  button: string;
  alt: string;
}

export interface IntroTranslations {
  heroTitle: string;
  heroFacts: string;
  story: string[];
  highlightsHeading: string;
  highlights: { blog: Highlight; lessons: Highlight };
  workHeading: string;
  timeline: TimelineRow[];
  workLink: string;
}

export interface WorkExperienceTranslations {
  title: string;
  intro: string;
  to: string;
  items: Entry[];
}

export interface ThesisTranslations {
  heading: string;
  title: string;
  meta: string;
  cvLine: string;
  paragraphs: string[];
  repositoryLink: string;
  repositoryText: string;
}

export interface EducationTranslations {
  title: string;
  intro: string;
  thesis: ThesisTranslations;
  items: Entry[];
}

export interface ContactTranslations {
  heading: string;
  availability: string;
  emailBtn: string;
  cvBtn: string;
  /** The hint on the email address before it is clicked. */
  copyHint: string;
  /** What the email address says for a moment after it is copied. */
  copied: string;
}

/** The browser title of each page, and the page for a path that does not exist. */
export interface MetaTranslations {
  home: string;
  work: string;
  education: string;
  cv: string;
  description: string;
  notFoundTitle: string;
  notFoundIntro: string;
  notFoundHome: string;
}

export interface TranslationDictionary {
  meta: MetaTranslations;
  nav: NavTranslations;
  sidebar: SidebarTranslations;
  cv: CvTranslations;
  intro: IntroTranslations;
  workExperience: WorkExperienceTranslations;
  education: EducationTranslations;
  contact: ContactTranslations;
}
