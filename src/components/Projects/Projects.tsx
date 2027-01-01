import type { ReactNode } from "react";
import Film from "../common/Film";
import { GITHUB_MARK } from "../common/githubMark";
import PageHeader from "../common/PageHeader";
import { BLOG_URL, DOUBLETAKE_URL, GITHUB_URL, LESSONS_URL, OLAF_URL, SITE_URL, pageStack, sheet, sheetRows } from "../common/links";
import { useLanguage } from "../../context/LanguageContext";
import type { ProjectId } from "../../i18n/projects";
import { useInTheMiddle } from "../../platform/useInTheMiddle";

interface Project {
  id: ProjectId;
  picture: string;
  filmFrom?: number;
  site?: string;
  code: string;
}

function projects(): Project[] {
  return [
    { id: "doubletake", picture: "doubletake", filmFrom: 0, site: "https://doubletake.cashil.dev", code: DOUBLETAKE_URL },
    { id: "blog", picture: "blog", filmFrom: 1.1, site: BLOG_URL, code: `${GITHUB_URL}/blog` },
    { id: "lessons", picture: "lessons", filmFrom: 0.3, site: LESSONS_URL, code: `${GITHUB_URL}/informatica` },
    { id: "olafRs", picture: "olaf", filmFrom: 0, site: OLAF_URL, code: `${GITHUB_URL}/olaf-rs` },
    { id: "fractals", picture: "fractals", site: "https://fractals.cashil.dev", code: `${GITHUB_URL}/Fractal-Drawer` },
    { id: "cashilDev", picture: "cashilDev", site: SITE_URL, code: `${GITHUB_URL}/cashil.dev` },
    { id: "slidevBrand", picture: "slidevBrand", filmFrom: 0, code: `${GITHUB_URL}/slidev-brand` },
    { id: "target", picture: "target", code: `${GITHUB_URL}/tARget` },
  ];
}

function IconLink({ href, label, project, children }: { href: string; label: string; project: string; children: ReactNode }) {
  return (
    <a
      href={href}
      title={label}
      aria-label={`${label}: ${project}`}
      className="inline-flex w-11 h-11 items-center justify-center rounded-full text-text-muted transition-colors hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
    >
      <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
        {children}
      </svg>
    </a>
  );
}

const browserWindow = (
  <g fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
    <rect x="2" y="3.5" width="20" height="17" rx="2.5" />
    <path d="M2 9h20M5.75 6.25h.01M9 6.25h.01" />
  </g>
);

function ProjectRow({ project: { id, picture, filmFrom, site, code } }: { project: Project }) {
  const { t } = useLanguage();
  const [row, inTheMiddle] = useInTheMiddle<HTMLElement>();
  const { name, text } = t.projects.items[id];
  return (
    <article ref={row} className="grid gap-4 py-7 lg:grid-cols-[minmax(0,7fr)_minmax(0,6fr)] lg:items-center lg:gap-14">
      <div className="contents lg:block">
        <div className="flex items-center justify-between gap-4 lg:justify-start">
          <h2 className="font-display text-2xl sm:text-4xl font-extrabold text-text-primary leading-tight">{name}</h2>
          <p className="-mr-2.5 flex">
            {site && (
              <IconLink href={site} label={t.projects.site} project={name}>
                {browserWindow}
              </IconLink>
            )}
            <IconLink href={code} label={t.projects.code} project={name}>
              <path fill="currentColor" d={GITHUB_MARK} />
            </IconLink>
          </p>
        </div>
        <p className="order-last max-w-[40ch] text-lg leading-snug text-text-secondary">{text}</p>
      </div>
      <a href={site ?? code} tabIndex={-1} aria-hidden="true">
        <Film name={picture} moving={filmFrom !== undefined && inTheMiddle} {...(filmFrom !== undefined && { playOnceFrom: filmFrom })} />
      </a>
    </article>
  );
}

export default function Projects() {
  const { t } = useLanguage();

  return (
    <div className={pageStack}>
      <PageHeader title={t.projects.title} intro={t.projects.intro} />
      <div className={sheet}>
        <div className={sheetRows}>
          {projects().map((project) => (
            <ProjectRow key={project.id} project={project} />
          ))}
        </div>
      </div>
    </div>
  );
}
