import { useState } from "react";
import { useLocation, useNavigate } from "../../platform/router";
import Intro from "../Intro/Intro";
import Education from "../Education/Education";
import WorkExperience from "../WorkExperience/WorkExperience";
import Cv from "../Cv/Cv";
import Projects from "../Projects/Projects";
import Privacy from "../Privacy/Privacy";
import NotFound from "../NotFound/NotFound";
import { useLanguage } from "../../context/LanguageContext";
import Contact from "../common/Contact";
import { pageWidth } from "../common/links";
import { PAGES as ADDRESSES, ROUTES, endsWithContact, pageIndex, routeIndex } from "../common/pager";
import { useAwakeAfterFirstInput, useDocumentHead, usePager } from "../../platform/pager";

const HOME = "/";
const onServer = typeof window === "undefined";

const PAGES: Record<string, JSX.Element> = {
  "/": <Intro />,
  "/work-experience": <WorkExperience />,
  "/education": <Education />,
  "/cv": <Cv />,
  "/projects": <Projects />,
  "/privacy": <Privacy />,
};

function Page({ address }: { address: string | undefined }) {
  return (
    <div className="flex min-h-[100dvh] flex-col overflow-x-clip print:min-h-0">
      <div className={`${pageWidth} w-full grow pt-6 sm:pt-8 pb-8 md:pb-10`}>{PAGES[address ?? ""] ?? <NotFound />}</div>
      {endsWithContact(address) && <Contact photo={address !== HOME} />}
    </div>
  );
}

export default function Body() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const index = routeIndex(pathname);
  const { t } = useLanguage();

  const page = pageIndex(pathname);
  useDocumentHead(page, t);

  const [first] = useState(index);
  const awake = useAwakeAfterFirstInput();
  const all = awake || index !== first;

  usePager(index, all, navigate);

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="pager relative focus:outline-none"
    >
      {index < 0 && <Page address={ADDRESSES[page]} />}
      <div data-pager-track className="relative">
        {ROUTES.map((route, at) =>
          all || at === index ? (
            <div key={route} data-page={route} data-slot={onServer ? "active" : undefined}>
              <Page address={route} />
            </div>
          ) : null
        )}
      </div>
    </main>
  );
}
