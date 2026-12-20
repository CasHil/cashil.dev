import ContactCta from "../common/ContactCta";
import PageHeader from "../common/PageHeader";
import { pageStack, textLink } from "../common/links";
import { useLanguage } from "../../context/LanguageContext";
import { projects } from "../../i18n/projects";
import type { TranslationDictionary } from "../../i18n/translations";
import type { ProjectId } from "../../i18n/projects";

function copyFor(id: ProjectId, t: TranslationDictionary) {
  if (id === "blog" || id === "lessons" || id === "fractals") {
    const { title, text } = t.intro.highlights[id];
    return { name: title, text };
  }
  return t.projects.items[id];
}

const link = `${textLink} text-base inline-flex items-center min-h-[44px]`;

export default function Projects() {
  const { t } = useLanguage();

  return (
    <div className={pageStack}>
      <PageHeader title={t.projects.title} intro={t.projects.intro} />
      <div data-hairline-list className="border-y border-border-subtle divide-y divide-border-subtle">
        {projects.map(({ id, site, code }) => {
          const { name, text } = copyFor(id, t);
          return (
            <article key={id} className="py-7 grid gap-3 sm:gap-10 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
              <h2 className="font-display text-xl sm:text-2xl font-extrabold text-text-primary leading-tight">
                {name}
              </h2>
              <div className="space-y-1 max-w-[62ch]">
                <p className="text-lg leading-relaxed text-text-secondary">{text}</p>
                <p className="flex flex-wrap gap-x-6">
                  {site && <a href={site} className={link}>{t.projects.site}</a>}
                  {code && <a href={code} className={link}>{t.projects.code}</a>}
                </p>
              </div>
            </article>
          );
        })}
      </div>
      <ContactCta />
    </div>
  );
}
