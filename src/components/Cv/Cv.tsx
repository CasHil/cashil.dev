import type { ReactNode } from "react";
import { useLanguage } from "../../context/LanguageContext";
import FormattedBullet from "../common/FormattedBullet";
import ProfileLinks from "../common/ProfileLinks";
import PageHeader from "../common/PageHeader";
import { EMAIL, cvPdf, pageStack, primaryButton, secondaryButton } from "../common/links";

const sectionHeading =
  "font-display text-lg font-extrabold text-text-primary border-b border-border-subtle pb-1.5";

const bulletClass =
  "flex items-start gap-2.5 leading-relaxed text-sm text-text-secondary";

interface CvSectionProps {
  id: string;
  heading: string;
  className: string;
  children: ReactNode;
}

function CvSection({ id, heading, className, children }: CvSectionProps) {
  return (
    <section aria-labelledby={id} className={className}>
      <h3 id={id} className={sectionHeading}>
        {heading}
      </h3>
      {children}
    </section>
  );
}

interface CvEntryProps {
  title: string;
  subtitle: string;
  startDate: string;
  endDate: string;
  lines: string[];
}

function CvEntry({ title, subtitle, startDate, endDate, lines }: CvEntryProps) {
  const { t } = useLanguage();
  return (
    <div className="space-y-2">
      <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5 sm:gap-4">
        <div>
          <h4 className="text-base font-medium text-text-primary">{title}</h4>
          <p className="text-sm text-text-secondary">{subtitle}</p>
        </div>
        <span className="text-sm text-text-muted shrink-0 tabular-nums">
          {startDate} {t.workExperience.to} {endDate}
        </span>
      </div>
      <ul className="space-y-1 max-w-[75ch]">
        {lines.map((line) => (
          <FormattedBullet key={line} text={line} plain className={bulletClass} />
        ))}
      </ul>
    </div>
  );
}

function CvHeader() {
  const { t } = useLanguage();
  return (
    <header className="space-y-2">
      <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-text-primary">
        {t.sidebar.name}
      </h2>
      <p className="text-base text-text-secondary">
        {t.cv.headline}, {t.sidebar.location}
      </p>
      <div className="flex flex-wrap items-center gap-x-5 text-sm text-text-muted">
        <a
          href={`mailto:${EMAIL}`}
          className="inline-flex items-center min-h-[44px] hover:text-text-primary transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          {EMAIL}
        </a>
        <ProfileLinks />
      </div>
    </header>
  );
}

function CvArticle() {
  const { t } = useLanguage();
  return (
    <article
      data-ui
      aria-label={t.cv.title}
      className="rounded-3xl p-6 sm:p-10 bg-surface border border-border-subtle shadow-sm space-y-8 print:p-0 print:border-none print:shadow-none"
    >
      <CvHeader />

      <CvSection id="cv-profile-heading" heading={t.cv.profileHeading} className="space-y-3">
        <p className="text-sm text-text-secondary leading-relaxed max-w-[75ch]">
          {t.cv.profile}
        </p>
      </CvSection>

      <CvSection id="cv-experience-heading" heading={t.cv.experienceHeading} className="space-y-5">
        {t.workExperience.items.map((role) => (
          <CvEntry
            key={role.id}
            title={role.title}
            subtitle={role.subtitle}
            startDate={role.startDate}
            endDate={role.endDate}
            lines={role.text.split("\n")}
          />
        ))}
      </CvSection>

      <CvSection id="cv-education-heading" heading={t.cv.educationHeading} className="space-y-5">
        {t.education.items.map((edu) => (
          <CvEntry
            key={edu.id}
            title={edu.subtitle}
            subtitle={edu.title}
            startDate={edu.startDate}
            endDate={edu.endDate}
            lines={[...edu.text.split("\n"), ...(edu.hasThesis ? [t.education.thesis.cvLine] : [])]}
          />
        ))}
      </CvSection>

      <CvSection id="cv-skills-heading" heading={t.cv.skillsHeading} className="space-y-3">
        <dl className="space-y-2 text-sm">
          {t.cv.skills.map((group) => (
            <div key={group.category} className="grid grid-cols-1 sm:grid-cols-4 gap-0.5 sm:gap-4">
              <dt className="font-medium text-text-primary">{group.category}</dt>
              <dd className="sm:col-span-3 text-text-secondary">{group.items}</dd>
            </div>
          ))}
        </dl>
      </CvSection>
    </article>
  );
}

export default function Cv() {
  const { t, language } = useLanguage();
  const pdf = cvPdf(language);
  const otherPdf = cvPdf(language === "nl" ? "en" : "nl");

  return (
    <div className={pageStack}>
      <PageHeader
        title={t.cv.title}
        screenOnly
        actions={
          <>
            <a href={pdf.url} download={pdf.fileName} className={primaryButton}>
              {t.cv.downloadPdf}
            </a>
            <a href={otherPdf.url} download={otherPdf.fileName} className={secondaryButton}>
              {t.cv.otherLanguagePdf}
            </a>
          </>
        }
      />

      <CvArticle />
    </div>
  );
}
