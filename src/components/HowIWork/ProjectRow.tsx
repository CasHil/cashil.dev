import type { HowIWorkTranslations, Language } from "../../i18n/types";
import { textLink } from "../common/links";
import { REPOS, type Check, type RepoId, type Snapshot, typicalMinutes } from "./github";

const titleLink = textLink.replace("whitespace-nowrap", "");
const TALLEST_PX = 48;
const SHORTEST_PX = 6;

const LOOK = {
  passed: "bg-text-primary",
  failed: "bg-accent border border-text-primary",
  running: "bg-text-primary still-running",
};

function CheckBars({ checks }: { checks: Check[] }) {
  const longest = Math.max(1, ...checks.map(({ minutes }) => minutes));
  return (
    <div aria-hidden="true" className="flex items-end gap-1" style={{ height: TALLEST_PX }}>
      {checks.map(({ id, outcome, minutes }) => (
        <span
          key={id}
          data-check={outcome}
          className={`w-2.5 rounded-sm ${LOOK[outcome]}`}
          style={{ height: Math.max(SHORTEST_PX, (minutes / longest) * TALLEST_PX) }}
        />
      ))}
    </div>
  );
}

const UNITS = [["day", 24 * 60], ["hour", 60], ["minute", 1]] as const;

export function ago(then: number, now: number, language: Language): string {
  const minutes = Math.round((now - then) / 60000);
  const [unit, size] = UNITS.find(([, length]) => minutes >= length) ?? UNITS[2];
  return new Intl.RelativeTimeFormat(language, { numeric: "auto" }).format(-Math.floor(minutes / size), unit);
}

interface ProjectRowProps {
  id: RepoId;
  name: string;
  now: Snapshot | null;
  copy: HowIWorkTranslations;
  language: Language;
}

function checksLine(checks: Check[], copy: HowIWorkTranslations): string {
  const finished = checks.filter(({ outcome }) => outcome !== "running").length;
  const passed = checks.filter(({ outcome }) => outcome === "passed").length;
  return copy.checks
    .replace("{passed}", String(passed))
    .replace("{all}", String(finished))
    .replace("{minutes}", String(Math.max(1, Math.round(typicalMinutes(checks)))));
}

export default function ProjectRow({ id, name, now, copy, language }: ProjectRowProps) {
  const project = now?.projects[id];
  return (
    <article className="py-7 grid gap-3 sm:gap-10 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
      <h3 className="text-xl leading-tight">
        <a href={`https://github.com/CasHil/${REPOS[id].repo}`} className={`${textLink} inline-flex items-center min-h-[44px]`}>{name}</a>
      </h3>
      {now && project && (
        <div className="space-y-2">
          {project.checks.length > 0 && <CheckBars checks={project.checks} />}
          {project.checks.length > 0 && <p className="text-base tabular-nums">{checksLine(project.checks, copy)}</p>}
          {project.latest && (
            <p className="text-base">
              {copy.latest.replace("{ago}", ago(project.latest.mergedAt, now.at, language))}{" "}
              <a href={project.latest.url} className={titleLink}>{project.latest.title}</a>
            </p>
          )}
        </div>
      )}
    </article>
  );
}
