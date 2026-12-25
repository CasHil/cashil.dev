import { Fragment } from "react";
import type { HowIWorkTranslations, PhaseId } from "../../i18n/types";
import type { Fresh } from "../../platform/useFreshOnReturn";
import PhaseDetail from "./PhaseDetail";
import PhaseName from "./PhaseName";
import type { Snapshot } from "./github";
import { PHASES, type TrackPhase, hasTracks, isOnRoute } from "./phases";

const MAIN = 26;
const TOP = 72;
const ROW = 42;
const REST = 24;

function Tracks({ phase, names }: { phase: TrackPhase; names: string[] }) {
  const height = names.length * ROW + REST;
  const gap = names.length > 4 ? 7.2 : 13;
  const x = (track: number) => MAIN + track * gap;
  const path = (track: number) =>
    `M${MAIN} -18C${MAIN} 0 ${x(track)} -8 ${x(track)} 12V${height - 24}C${x(track)} ${height - 8} ${MAIN} ${height - 14} ${MAIN} ${height}`;
  const reached = (track: number) => ((track * ROW + ROW / 2) / height) * 100;
  return (
    <span className="scroll-tracks" style={{ height }}>
      <svg aria-hidden="true" width={78} height={height}>
        {names.map((name, track) => track > 0 && (
          <Fragment key={name}>
            <path d={path(track)} className="track" />
            {isOnRoute(phase, track) && <path d={path(track)} pathLength={1} className="route narrow" />}
          </Fragment>
        ))}
        {names.map((name, track) => (
          <circle
            key={name}
            cx={x(track)}
            cy={track * ROW + ROW / 2}
            r={6}
            className={isOnRoute(phase, track) ? "stop reached" : "stop"}
            style={{ animationRange: `cover ${reached(track)}% cover ${reached(track) + 6}%` }}
          />
        ))}
      </svg>
      {names.map((name, track) => (
        <span key={name} className={`flex items-center text-base leading-tight ${isOnRoute(phase, track) ? "font-bold text-text-primary" : ""}`} style={{ height: ROW }}>{name}</span>
      ))}
    </span>
  );
}

interface PhaseRouteProps {
  copy: HowIWorkTranslations;
  numbers: Fresh<Snapshot>;
}

export default function PhaseRoute({ copy, numbers }: PhaseRouteProps) {
  const last: PhaseId = "rules";
  return (
    <ol className="phase-route">
      {PHASES.map((phase) => (
        <li key={phase} data-phase={phase} className="relative">
          {phase !== last && <span aria-hidden="true" className="rail"><span /></span>}
          <svg aria-hidden="true" width={52} height={56} className="phase-stop absolute left-0 top-0"><circle cx={MAIN} cy={28} r={9} className="stop reached" /></svg>
          <details>
            <summary>
              <span className="phase-button" style={{ minHeight: TOP }}><PhaseName phase={copy.phases[phase]} as="h2" /></span>
              {hasTracks(phase) && <Tracks phase={phase} names={copy.tracks[phase]} />}
            </summary>
            <div className="pb-6 pt-1"><PhaseDetail phase={phase} copy={copy} numbers={numbers} /></div>
          </details>
        </li>
      ))}
    </ol>
  );
}
