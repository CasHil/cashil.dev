import type { CSSProperties, ReactNode } from "react";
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
    "--brand-rgb": text,
  };
  return tokens;
}

function Arrow() {
  return (
    <svg
      className="ml-[0.2em] inline-block h-[0.55em] w-[0.55em] align-[0.06em] transition-transform group-hover:translate-x-1 group-hover:-translate-y-1"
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
  return (
    <div>
      <h3 className="font-display text-[clamp(1.75rem,9.2vw,3rem)] lg:text-[3.4rem] leading-none font-extrabold tracking-[-0.022em] text-text-primary">
        <a
          href={href}
          hrefLang={hrefLang}
          aria-label={`${title} ${t.nav.otherSite}`}
          data-external-link
          className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-brand"
        >
          {title}
          <Arrow />
        </a>
      </h3>
      <p className="mt-4 text-lg lg:text-xl leading-snug text-text-secondary max-w-[40ch]">{text}</p>
    </div>
  );
}

const columns = "group relative md:grid md:grid-cols-[2fr_3fr] md:items-center md:gap-x-10";
const edgeToEdge = "-mx-4 sm:-mx-8 md:mx-0";

function Demo({ item, film }: { item: HighlightItem; film: string }) {
  const [row, inTheMiddle] = useInTheMiddle<HTMLLIElement>();
  return (
    <li ref={row} className={`${columns} pb-10`}>
      <Words {...item} />
      <Film name={film} moving={inTheMiddle} className={`${edgeToEdge} mt-6 md:mt-0`} />
    </li>
  );
}

function Band({ item, colours, children }: { item: HighlightItem; colours: Colours; children: ReactNode }) {
  return (
    <li style={inColours(colours)} className={`${columns} band isolate pt-10 md:pt-0`}>
      <Words {...item} />
      {children}
    </li>
  );
}

function ObjectPicture({ name }: { name: string }) {
  return (
    <div className={edgeToEdge}>
      <img src={`/images/objects/${name}.webp`} alt="" loading="lazy" width={1100} height={880} className="block h-auto w-full" />
    </div>
  );
}

function Snowman() {
  return (
    <picture className="block h-[28rem]">
      <source media="(min-width: 768px)" srcSet="/images/objects/snowman.webp" />
      <img
        src="/images/objects/snowman-phone.webp"
        alt=""
        loading="lazy"
        width={900}
        height={1290}
        className="absolute bottom-0 left-1/2 -z-10 h-full w-screen max-w-none -translate-x-1/2 object-cover object-center"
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

      <ul className="pt-6">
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

      <p className="pt-10">
        <Link to="/projects" className={`${textLink} text-base inline-flex items-center min-h-[44px]`}>
          {t.intro.projectsLink}
        </Link>
      </p>
    </section>
  );
}
