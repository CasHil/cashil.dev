import { FIRST_TRY, type Moment, STOPS, TRACK_HEIGHTS, firstTry, trackPath } from "./drawing";
import { at } from "./moments";

export function Traveller({ path, ...moment }: Moment & { path: string }) {
  return (
    <>
      <path d={path} pathLength={1} className="traveller-rim" style={at(moment)} />
      <path d={path} pathLength={1} className="traveller" style={at(moment)} />
    </>
  );
}

const UNFINISHED = 0.45;

export function FirstTry() {
  const { start, fades } = FIRST_TRY;
  const stops = STOPS.filter((stop) => stop.phase === "test");
  return (
    <g className="first-try" style={at({ start, lasts: fades })}>
      {firstTry.map(({ track, lasts, finishes, foundProblems }) => (
        <g key={track}>
          <path
            d={trackPath("test", TRACK_HEIGHTS.test[track] ?? 0)[0]}
            pathLength={1}
            className="route"
            style={{ ...at({ start, lasts }), "--until": finishes ? 0 : UNFINISHED }}
          />
          {finishes && (
            <circle
              cx={stops[track]?.x}
              cy={stops[track]?.y}
              r={8}
              className="stop reached"
              style={{ "--start": `${start + lasts}s`, "--lit": foundProblems ? "var(--text-primary)" : "rgb(var(--accent-rgb))" }}
            />
          )}
        </g>
      ))}
    </g>
  );
}
