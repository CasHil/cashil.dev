import type { CSSProperties, ReactNode, RefObject } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { Link } from "../../platform/router";
import { useInTheMiddle } from "../../platform/useInTheMiddle";
import { BLOG_URL, DOUBLETAKE_URL, LESSONS_URL, OLAF_URL, sectionTitle, textLink, whiteBand } from "../common/links";
import Film from "../common/Film";

interface HighlightItem {
  title: string;
  text: string;
  href: string;
  hrefLang: string;
}

interface Colours {
  ground: string;
  text: string;
}

const WHITE_ON_TEAL: Colours = { ground: "11 107 120", text: "255 255 255" };
const WHITE_ON_PETROL: Colours = { ground: "10 61 69", text: "255 255 255" };
const BROWN_ON_SNOW: Colours = { ground: "238 237 236", text: "43 20 8" };

function inColours({ ground, text }: Colours): CSSProperties {
  const tokens: Record<`--${string}`, string> = {
    "--canvas-rgb": ground,
    "--text-primary-rgb": text,
    "--text-secondary-rgb": text,
    "--brand": `rgb(${text})`,
  };
  return tokens;
}

function Arrow() {
  return (
    <svg
      className="ml-[0.2em] inline-block align-[0.06em] transition-transform group-hover:translate-x-1 group-hover:-translate-y-1"
      width="0.55em"
      height="0.55em"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={3}
      aria-hidden="true"
    >
      <path strokeLinecap="square" d="M6 18L18 6M8 6h10v10" />
    </svg>
  );
}

function Words({ title, text, href, hrefLang }: HighlightItem) {
  const { t } = useLanguage();
  const lastWord = title.lastIndexOf(" ") + 1;
  return (
    <div>
      <h3 className="font-display text-[clamp(1.75rem,9.2vw,3rem)] lg:text-[3.4rem] leading-none font-extrabold tracking-[-0.022em] text-text-primary">
        <a
          href={href}
          hrefLang={hrefLang}
          aria-label={`${title} ${t.nav.otherSite}`}
          data-external-link
          className="after:absolute after:inset-0 focus-visible:outline-offset-4"
        >
          {title.slice(0, lastWord)}
          <span className="whitespace-nowrap">
            {title.slice(lastWord)}
            <Arrow />
          </span>
        </a>
      </h3>
      <p className="mt-4 text-lg lg:text-xl leading-snug text-text-secondary max-w-[40ch]">{text}</p>
    </div>
  );
}

const columns = "group relative md:grid md:grid-cols-[2fr_3fr] md:items-center md:gap-x-10";
const FROM_THE_TOP_LEFT = "0 0 0 1px rgb(10 29 71 / 0.1), 1rem 1.5rem 3rem rgb(10 29 71 / 0.18)";

interface BandProps {
  item: HighlightItem;
  colours?: Colours;
  children: ReactNode;
  row?: RefObject<HTMLLIElement>;
}

function Band({ item, colours, children, row }: BandProps) {
  return (
    <li ref={row} style={colours && inColours(colours)} className={`${columns} ${colours ? "band pt-10 md:pt-0" : "pb-16 md:pb-24"} isolate`}>
      <Words {...item} />
      {children}
    </li>
  );
}

function Demo({ item, film }: { item: HighlightItem; film: string }) {
  const [row, inTheMiddle] = useInTheMiddle<HTMLLIElement>();
  return (
    <Band item={item} row={row}>
      <div style={{ boxShadow: FROM_THE_TOP_LEFT, gridColumn: "1 / -1" }} className="mt-10">
        <Film name={film} moving={inTheMiddle} tallOnPhones />
      </div>
    </Band>
  );
}

const stage = "block h-96 md:h-[36rem]";
const centred = "absolute left-1/2 -translate-x-1/2 max-w-none -z-10";

function ObjectPicture({ name }: { name: string }) {
  return (
    <div className={`${stage} relative -z-10`}>
      <img
        src={`/images/objects/${name}.webp`}
        alt=""
        loading="lazy"
        width={1728}
        height={1152}
        className={`${centred} h-full w-auto`}
      />
    </div>
  );
}

function Snowman() {
  return (
    <picture className={stage}>
      <source media="(min-width: 1100px)" srcSet="/images/objects/snowman.webp" />
      <source media="(min-width: 768px)" srcSet="/images/objects/snowman-tablet.webp" />
      <img
        src="/images/objects/snowman-phone.webp"
        alt=""
        loading="lazy"
        width={1200}
        height={1680}
        className={`${centred} bottom-0 h-full w-screen object-cover`}
      />
    </picture>
  );
}

export default function Highlights() {
  const { t } = useLanguage();
  const { doubletake, blog, olafRs, lessons } = t.intro.highlights;

  return (
    <section aria-labelledby="highlights-heading" className={`${whiteBand} !mt-0 !pb-0`}>
      <h2 id="highlights-heading" className={sectionTitle}>
        {t.intro.highlightsHeading}
      </h2>

      <ul className="pt-10">
        <Demo item={{ ...doubletake, href: DOUBLETAKE_URL, hrefLang: "en" }} film="doubletake" />
        <Band item={{ ...blog, href: BLOG_URL, hrefLang: "en" }} colours={WHITE_ON_TEAL}>
          <ObjectPicture name="tab-key" />
        </Band>
        <Band item={{ ...olafRs, href: OLAF_URL, hrefLang: "en" }} colours={BROWN_ON_SNOW}>
          <Snowman />
        </Band>
        <Band item={{ ...lessons, href: LESSONS_URL, hrefLang: "nl" }} colours={WHITE_ON_PETROL}>
          <ObjectPicture name="duck" />
        </Band>
      </ul>

      <p className="pt-6">
        <Link to="/projects" className={`${textLink} text-base inline-flex items-center min-h-[44px]`}>
          {t.intro.projectsLink}
        </Link>
      </p>
    </section>
  );
}
