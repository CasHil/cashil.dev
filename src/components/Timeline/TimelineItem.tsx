import { TimelineItemData } from "../../types";
import { useLanguage } from "../../context/LanguageContext";
import FormattedBullet from "../common/FormattedBullet";
import { textLink } from "../common/links";

interface TimelineItemProps {
  data: TimelineItemData;
  /** Which field is the heading. A role leads with the employer, a degree with the degree. */
  lead: "title" | "subtitle";
}

export default function TimelineItem({ data, lead }: TimelineItemProps) {
  const { t } = useLanguage();
  const heading = lead === "title" ? data.title : data.subtitle;
  const second = lead === "title" ? data.subtitle : data.title;

  return (
    <article className="py-7 grid gap-3 sm:gap-10 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
      <div className="space-y-1">
        <h2 className="font-display text-xl sm:text-2xl font-extrabold text-text-primary leading-tight">
          {heading}
        </h2>
        <p className="text-base text-text-secondary">{second}</p>
        <p className="text-base text-text-muted tabular-nums">
          {data.startDate} {t.workExperience.to} {data.endDate}
        </p>
      </div>

      <div className="space-y-3 max-w-[62ch]">
        {data.text && (
          <ul className="space-y-2">
            {data.text.split("\n").map((line) => (
              <FormattedBullet key={line} text={line} />
            ))}
          </ul>
        )}
        {data.skills && data.skills.length > 0 && (
          <p className="text-base text-text-muted">{data.skills.join(", ")}</p>
        )}
        {data.link && (
          <a
            href={data.link.url}
            className={`${textLink} text-base inline-flex items-center min-h-[44px]`}
          >
            {data.link.label}
          </a>
        )}
      </div>
    </article>
  );
}
