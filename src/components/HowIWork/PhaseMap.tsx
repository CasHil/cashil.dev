import { useState } from "react";
import type { HowIWorkTranslations, PhaseId } from "../../i18n/types";
import PhaseName from "./PhaseName";
import Replay from "./Replay";
import { ARROWS, BUTTONS, COLUMNS, LINES, SECOND_VERSION, SIZE, STOPS, TRACK_HEIGHTS, TRACK_LABELS, WAY_BACK } from "./drawing";
import { PHASES, type TrackPhase, hasTracks, isOnRoute } from "./phases";
import { FirstTry, Traveller } from "./Travellers";
import { at } from "./moments";

const share = (part: number, whole: number) => `${(part / whole) * 100}%`;

function TrackNames({ phase, names }: { phase: TrackPhase; names: string[] }) {
  return (
    <>
      {names.map((name, track) => (
        <text key={name} x={TRACK_LABELS[phase]} y={(TRACK_HEIGHTS[phase][track] ?? 0) - 11} className={isOnRoute(phase, track) ? "on-route" : ""}>
          {name}
        </text>
      ))}
    </>
  );
}

function Marks({ phase, copy }: { phase: PhaseId; copy: HowIWorkTranslations }) {
  if (phase === "maintain") return <text x={720} y={520} className="on-route">{copy.marks.check}</text>;
  if (phase === "rules") return <text x={300} y={520} className="on-route">{copy.marks.rules}</text>;
  if (phase !== "test") return null;
  return (
    <>
      <path d={WAY_BACK.path} className="way-back" />
      <path d="M500 166l-8-17h16z" className="way-back-tip" />
      <text x={675} y={101} textAnchor="middle">{copy.marks.back}</text>
    </>
  );
}

function PhaseDrawing({ phase, copy, faded }: { phase: PhaseId; copy: HowIWorkTranslations; faded: boolean }) {
  const lines = LINES.filter((line) => line.phase === phase);
  const intro = `${PHASES.indexOf(phase) * 0.11}s`;
  return (
    <g className="phase" opacity={faded ? 0.3 : 1}>
      {lines.map(({ path }) => <path key={path} d={path} pathLength={1} className="track" style={{ "--start": intro }} />)}
      {lines.map(({ path, start, lasts }) =>
        start !== undefined && lasts !== undefined && <path key={path} d={path} pathLength={1} className="route" style={at({ start, lasts })} />,
      )}
      {phase === "test" && <FirstTry />}
      <Marks phase={phase} copy={copy} />
      {hasTracks(phase) && <TrackNames phase={phase} names={copy.tracks[phase]} />}
      {STOPS.filter((stop) => stop.phase === phase).map(({ x, y, start }) => (
        <circle key={`${x} ${y}`} cx={x} cy={y} r={8} className={start === undefined ? "stop" : "stop reached"} style={{ "--start": `${start ?? 0}s` }} />
      ))}
      {ARROWS.filter((arrow) => arrow.phase === phase).map(({ x, y, start }) => (
        <g key={x}>
          <path d={`M${x} ${y}l-13 28h26z`} className="tip-waiting" />
          <path d={`M${x} ${y}l-13 28h26z`} className="tip" style={{ "--start": `${start ?? 0}s` }} />
        </g>
      ))}
    </g>
  );
}

interface PhaseMapProps {
  copy: HowIWorkTranslations;
  open: PhaseId | null;
  onOpen: (phase: PhaseId) => void;
}

export default function PhaseMap({ copy, open, onOpen }: PhaseMapProps) {
  const [pointedAt, setPointedAt] = useState<PhaseId | null>(null);
  return (
    <div className="relative">
      <Replay copy={copy}>
        <svg viewBox={`0 0 ${SIZE.width} ${SIZE.height}`} role="img" aria-label={copy.mapLabel} className="block w-full">
          {COLUMNS.map(({ x, bottom }) => <path key={x} d={`M${x} 14V${bottom}`} className="column" />)}
          {PHASES.map((phase) => <PhaseDrawing key={phase} phase={phase} copy={copy} faded={pointedAt !== null && pointedAt !== phase} />)}
          {LINES.map(({ path, start, lasts }) => start !== undefined && lasts !== undefined && <Traveller key={path} path={path} start={start} lasts={lasts} />)}
          <Traveller {...WAY_BACK} />
          <Traveller {...SECOND_VERSION} />
        </svg>
      </Replay>
      {PHASES.map((phase) => (
        <button
          key={phase}
          type="button"
          aria-expanded={phase === open}
          aria-controls={`phase-${phase}`}
          onClick={() => onOpen(phase)}
          onPointerEnter={() => setPointedAt(phase)}
          onPointerLeave={() => setPointedAt(null)}
          className="phase-button absolute"
          style={{ left: share(BUTTONS[phase].x, SIZE.width), top: share(BUTTONS[phase].y, SIZE.height), width: share(BUTTONS[phase].width, SIZE.width) }}
        >
          <PhaseName phase={copy.phases[phase]} />
        </button>
      ))}
    </div>
  );
}
