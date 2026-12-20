import { useState } from "react";
import { useLocation, useNavigate } from "../../platform/router";
import Intro from "../Intro/Intro";
import Education from "../Education/Education";
import WorkExperience from "../WorkExperience/WorkExperience";
import Cv from "../Cv/Cv";
import Projects from "../Projects/Projects";
import NotFound from "../NotFound/NotFound";
import { useLanguage } from "../../context/LanguageContext";
import { ROUTES, pageIndex, routeIndex } from "../common/pager";
import { useAwakeAfterFirstInput, useDocumentHead, usePager } from "../../platform/pager";

const onServer = typeof window === "undefined";

const PAGES: Record<string, JSX.Element> = {
  "/": <Intro />,
  "/work-experience": <WorkExperience />,
  "/education": <Education />,
  "/cv": <Cv />,
};

export default function Body() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const index = routeIndex(pathname);
  const { t } = useLanguage();

  const page = pageIndex(pathname);
  useDocumentHead(page, t);
  // Stryker disable next-line EqualityOperator: Lone only shows when index < 0, so the path is not "/" and page is never 0
  const Lone = page < 0 ? NotFound : Projects;

  const [first] = useState(index);
  const awake = useAwakeAfterFirstInput();
  const all = awake || index !== first;

  usePager(index, all, navigate);

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="pager relative min-h-[100dvh] print:min-h-0 pb-8 md:pb-10 -mx-4 px-4 sm:-mx-8 sm:px-8 lg:-mx-12 lg:px-12 focus:outline-none"
    >
      {index < 0 && <Lone />}
      <div data-pager-track className="relative">
        {ROUTES.map((route, at) =>
          all || at === index ? (
            <div key={route} data-page={route} data-slot={onServer ? "active" : undefined}>
              {PAGES[route]}
            </div>
          ) : null
        )}
      </div>
    </main>
  );
}
