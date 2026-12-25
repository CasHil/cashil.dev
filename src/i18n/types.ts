import type { Entry, ShortVersionPage } from "./career";
import type { FeaturedProjectId, ProjectId } from "./projects";

export type Language = "en" | "nl";

export interface NavTranslations {
  overview: string;
  work: string;
  education: string;
  cv: string;
  blog: string;
  otherSite: string;
  toDark: string;
  toLight: string;
  skip: string;
  main: string;
  menu: string;
  close: string;
  settings: string;
  dark: string;
  light: string;
  language: string;
  theme: string;
  lightShort: string;
  darkShort: string;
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

interface SkillGroup {
  category: string;
  items: string;
}

interface TimelineRow {
  period: string;
  what: string;
  page: ShortVersionPage;
}

interface Highlight {
  title: string;
  text: string;
  button: string;
}

export interface IntroTranslations {
  heroTitle: string;
  heroFacts: string;
  story: string[];
  highlightsHeading: string;
  highlights: Record<FeaturedProjectId, Highlight>;
  projectsLink: string;
  workHeading: string;
  timeline: TimelineRow[];
  workLink: string;
}

interface Project {
  name: string;
  text: string;
}

export interface ProjectsTranslations {
  title: string;
  intro: string;
  site: string;
  code: string;
  howIWork: string;
  items: Record<Exclude<ProjectId, FeaturedProjectId>, Project>;
}

export type PhaseId = "plan" | "design" | "build" | "test" | "review" | "deploy" | "maintain" | "rules";

export interface Phase {
  name: string;
  who: string;
  how: string[];
  points: string[];
  me: string;
  agents: string;
  example: string;
  link?: string;
}

export type RepoCheckId = "tests" | "description" | "pinned" | "filmed" | "agent" | "mutation";

export interface HowIWorkTranslations {
  title: string;
  intro: string;
  change: string;
  mapLabel: string;
  labels: Record<"me" | "agents" | "example" | "now" | "unsolved", string>;
  replay: Record<"play" | "pause" | "resume", string>;
  marks: Record<"back" | "check" | "rules" | "again", string>;
  phases: Record<PhaseId, Phase>;
  tracks: Record<"build" | "test" | "review", string[]>;
  repoChecks: { heading: string; rows: Record<RepoCheckId, string>; yes: string; no: string; all: string; allBut: string };
  unsolved: string[];
  now: Record<"build" | "test" | "deploy" | "waiting" | "failed", string>;
  story: { when: string; what: string }[];
}

export interface WorkExperienceTranslations {
  title: string;
  intro: string;
  to: string;
  items: Entry[];
}

interface ThesisTranslations {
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
  copyHint: string;
  copied: string;
}

export interface MetaTranslations {
  home: string;
  work: string;
  projects: string;
  howIWork: string;
  education: string;
  cv: string;
  description: string;
  notFoundTitle: string;
  notFoundReason: string;
  notFoundHome: string;
}

export interface TranslationDictionary {
  meta: MetaTranslations;
  nav: NavTranslations;
  sidebar: SidebarTranslations;
  cv: CvTranslations;
  intro: IntroTranslations;
  workExperience: WorkExperienceTranslations;
  projects: ProjectsTranslations;
  howIWork: HowIWorkTranslations;
  education: EducationTranslations;
  contact: ContactTranslations;
}
