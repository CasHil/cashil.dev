import { Link } from "../../platform/router";
import { useLanguage } from "../../context/LanguageContext";
import type { TranslationDictionary } from "../../i18n/translations";
import { sectionTitle, textLink, whiteBand } from "../common/links";

type Row = TranslationDictionary["intro"]["timeline"][number];

function ShortVersionRow({ row, now = false }: { row: Row; now?: boolean }) {
  return (
    <div className={`group relative ${now ? "pt-1 pb-6 md:row-span-5" : "grid grid-cols-[7rem_1fr] gap-4 py-2"}`}>
      <dt className={`text-text-muted tabular-nums ${now ? "text-lg" : "text-base"}`}>{row.period}</dt>
      <dd className={`text-text-primary ${now ? "font-display text-3xl sm:text-4xl font-extrabold" : "text-base font-semibold"}`}>
        <Link
          to={row.page}
          className="underline decoration-transparent underline-offset-4 transition-colors group-hover:decoration-current focus-visible:decoration-current after:absolute after:inset-0"
        >
          {row.what}
        </Link>
      </dd>
    </div>
  );
}

export default function WorkHighlights() {
  const { t } = useLanguage();
  const [now, ...before] = t.intro.timeline;

  return (
    <section aria-labelledby="work-heading" className={`${whiteBand} !-mb-8 md:!-mb-10 space-y-6`}>
      <h2 id="work-heading" className={sectionTitle}>
        {t.intro.workHeading}
      </h2>

      <dl className="md:grid md:grid-cols-[2fr_3fr] md:gap-x-10">
        {now && <ShortVersionRow row={now} now />}
        {before.map((row) => (
          <ShortVersionRow key={row.what} row={row} />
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
