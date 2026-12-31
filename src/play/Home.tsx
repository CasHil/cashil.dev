import { useSyncExternalStore } from "react";
import { useLanguage } from "../context/LanguageContext";
import { Link } from "../platform/router";
import ContactButtons from "../components/common/ContactButtons";
import Marked from "../components/common/Marked";
import WorkHighlights from "../components/Intro/WorkHighlights";
import { highlightItems } from "../components/Intro/Highlights";
import { textLink } from "../components/common/links";
import Career from "./Career";
import Guess from "./Guess";
import Students from "./Students";
import "./play.css";

const readLook = () => document.documentElement.dataset.look ?? "1";
function onLook(listener: () => void) {
  window.addEventListener("look", listener);
  return () => window.removeEventListener("look", listener);
}

function Title() {
  const { t } = useLanguage();
  return (
    <h1 id="hero-title" className="big-title">
      <Marked text={t.intro.heroTitle.replace("I build", "I\u00a0build").replace("to use", "to\u00a0use")} />
    </h1>
  );
}

function Facts() {
  const { t } = useLanguage();
  return (
    <div>
      <p className="facts">{t.intro.heroFacts}</p>
      <div className="mt-6">
        <ContactButtons />
      </div>
    </div>
  );
}

function Story() {
  const { t } = useLanguage();
  const [first, ...rest] = t.intro.story;
  return (
    <section className="story">
      <div className="story-side" />
      <div className="story-text">
        <p className="story-lead">
          <Marked text={first ?? ""} />
        </p>
        {rest.map((p) => (
          <p key={p}>
            <Marked text={p} />
          </p>
        ))}
      </div>
    </section>
  );
}

function Projects() {
  const { t } = useLanguage();
  return (
    <section aria-labelledby="highlights-heading">
      <h2 id="highlights-heading" className="section-title">
        {t.intro.highlightsHeading}
      </h2>
      <ul className="work">
        {highlightItems(t).map((item) => (
          <li key={item.href}>
            <a href={item.href} hrefLang={item.hrefLang} className="work-item">
              <div className={"clip" in item.show ? "work-picture work-clip" : "work-picture"}>
                {"clip" in item.show ? (
                  <picture>
                    <source media="(prefers-reduced-motion: reduce)" srcSet={item.show.still} />
                    <img src={item.show.clip} alt="" width={1024} height={508} className="block h-auto w-full" />
                  </picture>
                ) : (
                  <>
                    <img src={item.show.slide} alt="" className="absolute inset-0 h-full w-full object-cover" />
                    <div className={`swap-picture ${item.show.turn} ${item.show.visual} absolute inset-0 bg-cover bg-center`} />
                  </>
                )}
              </div>
              <div className="work-text">
                <h3>
                  {item.title}
                  <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5} aria-hidden="true">
                    <path strokeLinecap="square" d="M6 18L18 6M8 6h10v10" />
                  </svg>
                </h3>
                <p>{item.text}</p>
              </div>
            </a>
          </li>
        ))}
      </ul>
      <Link to="/projects" className={`${textLink} text-lg inline-flex items-center min-h-[44px]`}>
        {t.intro.projectsLink}
      </Link>
    </section>
  );
}

function White() {
  return (
    <>
      <section className="page-opening on-field">
        <Title />
        <div className="white-row">
          <Facts />
        </div>
      </section>
      <Guess />
      <Projects />
      <Story />
      <WorkHighlights />
    </>
  );
}

function Indigo() {
  return (
    <>
      <section className="page-opening on-field">
        <Title />
        <div className="indigo-row">
          <Facts />
          <Students />
        </div>
      </section>
      <Projects />
      <Story />
      <WorkHighlights />
    </>
  );
}

function Yellow() {
  return (
    <>
      <section className="page-opening on-field yellow-row">
        <div>
          <Title />
          <div className="mt-8">
            <Facts />
          </div>
        </div>
        <Career />
      </section>
      <Projects />
      <Story />
    </>
  );
}

const LOOKS: Record<string, JSX.Element> = { "1": <White />, "2": <Indigo />, "3": <Yellow /> };

export default function Home() {
  const look = useSyncExternalStore(onLook, readLook, () => "1");
  return <div className="home">{LOOKS[look]}</div>;
}
