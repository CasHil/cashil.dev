import ContactCta from "../common/ContactCta";
import PageHeader from "../common/PageHeader";
import { BLOG_URL, LESSONS_URL, pageStack, textLink } from "../common/links";
import { useLanguage } from "../../context/LanguageContext";
import type { TranslationDictionary } from "../../i18n/translations";
import type { ProjectId } from "../../i18n/projects";

function copyFor(id: ProjectId, t: TranslationDictionary) {
  if (id === "blog" || id === "lessons" || id === "fractals") {
    const { title, text } = t.intro.highlights[id];
    return { name: title, text };
  }
  return t.projects.items[id];
}

interface ProjectLinks {
  id: ProjectId;
  site?: string;
  code?: string;
}

function projectLinks(): ProjectLinks[] {
  return [
    { id: "blog", site: BLOG_URL },
    { id: "lessons", site: LESSONS_URL },
    { id: "fractals", site: "https://fractals.cashil.dev" },
    { id: "chords", site: "https://chords.cashil.dev" },
    { id: "olafRs", code: "https://github.com/CasHil/olaf-rs" },
    { id: "cashilDev", code: "https://github.com/CasHil/cashil.dev" },
    { id: "slidevBrand", code: "https://github.com/CasHil/slidev-brand" },
    { id: "paymentRequests", code: "https://github.com/CasHil/payment-request-application" },
    { id: "cvInAnHour", site: "https://cashil.github.io/harvest-ai-hackathon/", code: "https://github.com/CasHil/harvest-ai-hackathon" },
    { id: "escapeRoom", site: "https://cashil.github.io/digitale_escaperoom_binaire_getallen" },
    { id: "target", code: "https://github.com/CasHil/tARget" },
    { id: "floorPlans", code: "https://github.com/CasHil/FML-downloader-chrome-extension" },
  ];
}

export default function Projects() {
  const { t } = useLanguage();
  const link = `${textLink} text-base inline-flex items-center min-h-[44px]`;

  return (
    <div className={pageStack}>
      <PageHeader title={t.projects.title} intro={t.projects.intro} />
      <div data-hairline-list className="border-y border-border-subtle divide-y divide-border-subtle">
        {projectLinks().map(({ id, site, code }) => {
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
