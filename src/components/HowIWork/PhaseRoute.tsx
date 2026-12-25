import type { HowIWorkTranslations, PhaseId } from "../../i18n/types";
import type { Fresh } from "../../platform/useFreshOnReturn";
import { textLink } from "../common/links";
import PhaseDetail from "./PhaseDetail";
import type { Snapshot } from "./github";
import { PHASES, TALKED_OVER, TIMED_MOMENTS, type TrackPhase, hasTracks, isOnRoute } from "./phases";

function Tracks({ phase, names }: { phase: TrackPhase; names: string[] }) {
  return (
    <ul className="branches">
      {names.map((name, track) => (
        <li key={name} data-on-route={isOnRoute(phase, track)}><span aria-hidden="true" className="lit" />{name}</li>
      ))}
    </ul>
  );
}

function Story({ phase, story }: { phase: PhaseId; story: HowIWorkTranslations["story"] }) {
  const moments = (TIMED_MOMENTS[phase] ?? []).flatMap((at) => story[at] ?? []);
  if (moments.length === 0) return null;
  return (
    <ul className="moments">
      {moments.map(({ when, what }) => (
        <li key={what}><b>{when}</b><span>{what}</span></li>
      ))}
    </ul>
  );
}

interface PhaseRouteProps {
  copy: HowIWorkTranslations;
  numbers: Fresh<Snapshot>;
}

export default function PhaseRoute({ copy, numbers }: PhaseRouteProps) {
  return (
    <div className="phase-route">
      <span aria-hidden="true" className="line"><span /></span>
      <span aria-hidden="true" className="line-head" />
      <ol>
        {PHASES.map((phase, at) => (
          <li key={phase} id={phase} data-phase={phase}>
            <span aria-hidden="true" className="phase-stop" />
            <details>
              <summary>
                <h2>{copy.phases[phase].name}</h2>
                <span className="who">{at < TALKED_OVER ? copy.story[at]?.what : copy.phases[phase].who}</span>
              </summary>
              <PhaseDetail phase={phase} copy={copy} numbers={numbers} />
            </details>
            {hasTracks(phase) && <Tracks phase={phase} names={copy.tracks[phase]} />}
            <Story phase={phase} story={copy.story} />
          </li>
        ))}
      </ol>
      <p className="line-end"><a href="#plan" className={`${textLink} text-base inline-flex items-center`}>{copy.marks.again}</a></p>
    </div>
  );
}
