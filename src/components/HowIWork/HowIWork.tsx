import ContactCta from "../common/ContactCta";
import FormattedBullet from "../common/FormattedBullet";
import PageHeader from "../common/PageHeader";
import { pageStack } from "../common/links";
import { useLanguage } from "../../context/LanguageContext";
import { useFreshOnReturn } from "../../platform/useFreshOnReturn";
import ChangeMap from "./ChangeMap";
import ProjectRow from "./ProjectRow";
import { loadSnapshot } from "./github";

const heading = "text-3xl sm:text-4xl leading-tight";

export default function HowIWork() {
  const { t, language } = useLanguage();
  const fresh = useFreshOnReturn(loadSnapshot);
  const now = fresh.state === "loaded" ? fresh.value : null;
  const copy = t.howIWork;
  const { highlights } = t.intro;
  const projects = [
    { id: "doubletake", name: highlights.doubletake.title },
    { id: "blog", name: highlights.blog.title },
    { id: "lessons", name: highlights.lessons.title },
    { id: "olafRs", name: highlights.olafRs.title },
    { id: "cashilDev", name: t.projects.items.cashilDev.name },
  ] as const;

  return (
    <div className={pageStack}>
      <PageHeader title={copy.title} intro={copy.intro} />
      <section className="space-y-6">
        <h2 className={heading}>{copy.mapHeading}</h2>
        <ChangeMap now={now} copy={copy} />
        <output data-numbers className="block text-base text-text-muted">
          {copy.status[fresh.state]}{now && now.open.quiet > 0 && ` ${copy.quiet.replace("{n}", String(now.open.quiet))}`}
        </output>
      </section>
      <section className="space-y-6">
        <div className="space-y-2">
          <h2 className={heading}>{copy.projectsHeading}</h2>
          <p className="max-w-[62ch]">{copy.projectsLegend}</p>
        </div>
        <div data-hairline-list className="border-y border-border-subtle divide-y divide-border-subtle">
          {projects.map(({ id, name }) => (
            <ProjectRow key={id} id={id} name={name} now={now} copy={copy} language={language} />
          ))}
        </div>
      </section>
      <section className="space-y-6">
        <h2 className={heading}>{copy.rulesHeading}</h2>
        <ul className="space-y-3 max-w-[62ch]">
          {copy.rules.map((rule) => <FormattedBullet key={rule} text={rule} />)}
        </ul>
      </section>
      <ContactCta />
    </div>
  );
}
