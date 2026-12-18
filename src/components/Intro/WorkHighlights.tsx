import { Link } from "../../platform/router";
import { useLanguage } from "../../context/LanguageContext";
import { textLink } from "../common/links";

export default function WorkHighlights() {
  const { t } = useLanguage();

  return (
    <section aria-labelledby="work-heading" className="space-y-4">
      <h2
        id="work-heading"
        className="font-display text-3xl sm:text-4xl font-extrabold text-text-primary"
      >
        {t.intro.workHeading}
      </h2>

      <dl className="border-y border-border-subtle divide-y divide-border-subtle">
        {t.intro.timeline.map((row) => (
          <div
            key={row.what}
            className="group relative py-4 grid gap-1 sm:gap-10 sm:grid-cols-[9rem_minmax(0,1fr)] sm:items-baseline"
          >
            <dt className="text-base text-text-muted tabular-nums">{row.period}</dt>
            <dd className="text-lg sm:text-xl font-semibold text-text-primary">
              <Link
                to={row.page}
                className="underline decoration-transparent underline-offset-4 transition-colors group-hover:decoration-current focus-visible:decoration-current after:absolute after:inset-0"
              >
                {row.what}
              </Link>
            </dd>
          </div>
        ))}
      </dl>

      <Link
        to="/work-experience"
        className={`${textLink} text-base inline-flex items-center min-h-[44px]`}
      >
        {t.intro.workLink}
      </Link>
    </section>
  );
}
