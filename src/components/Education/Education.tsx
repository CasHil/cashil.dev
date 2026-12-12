import Timeline from "../Timeline/Timeline";
import ContactCta from "../common/ContactCta";
import PageHeader from "../common/PageHeader";
import Marked from "../common/Marked";
import { useLanguage } from "../../context/LanguageContext";
import { pageStack, textLink } from "../common/links";

export default function Education() {
  const { t } = useLanguage();
  const thesis = t.education.thesis;

  return (
    <div className={pageStack}>
      <PageHeader title={t.education.title} intro={t.education.intro} plain />

      {/* The degree is the heading and the university the line under it, as on the CV. */}
      <Timeline data={t.education.items} lead="subtitle">
      <section
        aria-labelledby="thesis-title"
        className="py-7 grid gap-3 sm:gap-10 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]"
      >
        <div className="space-y-1">
          <h2
            id="thesis-title"
            className="font-display text-xl sm:text-2xl font-extrabold text-text-primary leading-tight"
          >
            {thesis.heading}
          </h2>
          <p className="text-base text-text-muted">{thesis.meta}</p>
        </div>
        <div className="space-y-3 max-w-[62ch]">
          <p lang="en" className="text-lg font-semibold text-text-primary leading-snug">
            {thesis.title}
          </p>
          {thesis.paragraphs.map((paragraph) => (
            <p key={paragraph} className="text-lg text-text-secondary leading-relaxed">
              <Marked text={paragraph} />
            </p>
          ))}
          <a
            href={thesis.repositoryLink}
            target="_blank"
            rel="noopener noreferrer"
            className={`${textLink} text-base inline-flex items-center min-h-[44px]`}
          >
            {thesis.repositoryText}
          </a>
        </div>
      </section>
      </Timeline>

      <ContactCta />
    </div>
  );
}
