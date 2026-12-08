export type Language = "en" | "nl";

export interface NavTranslations {
  overview: string;
  work: string;
  education: string;
  cv: string;
  blog: string;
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

export interface IntroTranslations {
  heroTitle: string;
  heroFacts: string;
  story: string[];
  workHeading: string;
  timeline: TimelineRow[];
  workLink: string;
}

export interface WorkRole {
  title: string;
  subtitle: string;
  startDate: string;
  endDate: string;
  current?: boolean;
  text: string;
  skills: string[];
  /** A link under the bullets, such as the lessons from a teaching role. */
  link?: { label: string; url: string };
}

export interface WorkExperienceTranslations {
  title: string;
  intro: string;
  to: string;
  items: WorkRole[];
}

export interface EducationItem {
  title: string;
  subtitle: string;
  startDate: string;
  endDate: string;
  text: string;
  skills: string[];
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
  items: EducationItem[];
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
  blog: string;
  description: string;
  notFoundTitle: string;
  notFoundIntro: string;
  notFoundHome: string;
}

/** The blog: the list of posts and what a post page adds around the post. */
export interface BlogTranslations {
  title: string;
  intro: string;
  rss: string;
  allPosts: string;
  published: string;
  contents: string;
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
  blog: BlogTranslations;
}
